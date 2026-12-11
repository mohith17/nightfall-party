import { Server } from 'socket.io';
import {
  ChatChannel,
  ChatMessage,
  ClientToServerEvents,
  ConductorMode,
  IGameEngine,
  MafiaSettings,
  Player,
  RoomPoll,
  RoomState,
  ServerToClientEvents,
  ThemeId,
  VoicePermissions,
} from '@nightfall/shared';
import { AsyncRoomQueue } from './AsyncRoomQueue.js';

export class RoomInstance {
  public readonly queue = new AsyncRoomQueue();
  public state: RoomState;
  private gameState: unknown = null;
  private phaseTimer: NodeJS.Timeout | null = null;
  private disconnectTimers = new Map<string, NodeJS.Timeout>();
  private chatLog: ChatMessage[] = [];
  private activePoll: RoomPoll | null = null;

  constructor(
    code: string,
    host: Player,
    private readonly engine: IGameEngine,
    private readonly io: Server<ClientToServerEvents, ServerToClientEvents>,
    private readonly onVoiceMatrixChanged?: (
      roomCode: string,
      matrix: Record<string, VoicePermissions>
    ) => void
  ) {
    this.state = {
      code,
      gameId: engine.gameId,
      theme: 'pastel-cream',
      conductorMode: 'SYSTEM',
      status: 'LOBBY',
      players: [host],
      maxPlayers: engine.maxPlayers,
      mafiaSettings: {
        mafiaCount: 1,
        doctorCount: 1,
        detectiveCount: 1,
        debateSeconds: 90,
      },
    };
  }

  getVoiceMatrix(): Record<string, VoicePermissions> {
    if (this.state.status === 'IN_GAME' && this.gameState) {
      return this.engine.getPhaseSnapshot(this.gameState).voiceMatrix;
    }
    const allIds = this.state.players.map((p) => p.id);
    const matrix: Record<string, VoicePermissions> = {};
    for (const id of allIds) {
      const others = allIds.filter((other) => other !== id);
      matrix[id] = {
        canSpeakTo: others,
        canHearFrom: others,
        isGhostChannel: false,
      };
    }
    return matrix;
  }

  getAllowedSpeakersFor(playerId: string): string[] {
    return this.getVoiceMatrix()[playerId]?.canHearFrom ?? [];
  }

  async addPlayer(player: Player): Promise<void> {
    return this.queue.enqueue(async () => {
      const existing = this.state.players.find((p) => p.id === player.id);
      if (existing) {
        this.clearDisconnectTimer(player.id);
        existing.isConnected = true;
        existing.name = player.name;
        this.broadcastSync();
        return;
      }
      if (this.state.status !== 'LOBBY') throw new Error('Game already started');
      if (this.state.players.length >= this.state.maxPlayers) throw new Error('Room is full');
      this.state.players.push(player);
      this.broadcastSync();
    });
  }

  async reconnectPlayer(playerId: string): Promise<boolean> {
    return this.queue.enqueue(async () => {
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) return false;
      this.clearDisconnectTimer(playerId);
      player.isConnected = true;
      this.broadcastSync();
      return true;
    });
  }

  markDisconnected(playerId: string, onEmptyRoom: () => void): void {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return;
    player.isConnected = false;
    this.broadcastSync(false);

    this.clearDisconnectTimer(playerId);
    const timer = setTimeout(() => {
      void this.removePlayer(playerId).then((isEmpty) => {
        if (isEmpty) onEmptyRoom();
      });
    }, 15_000);
    this.disconnectTimers.set(playerId, timer);
  }

  private clearDisconnectTimer(playerId: string): void {
    const existing = this.disconnectTimers.get(playerId);
    if (existing) {
      clearTimeout(existing);
      this.disconnectTimers.delete(playerId);
    }
  }

  async removePlayer(playerId: string): Promise<boolean> {
    return this.queue.enqueue(async () => {
      this.clearDisconnectTimer(playerId);
      const idx = this.state.players.findIndex((p) => p.id === playerId);
      if (idx === -1) return this.state.players.length === 0;
      const [removed] = this.state.players.splice(idx, 1);

      if (this.state.players.length === 0) {
        if (this.phaseTimer) clearTimeout(this.phaseTimer);
        return true;
      }

      if (removed.isHost) this.state.players[0].isHost = true;
      this.broadcastSync();
      return false;
    });
  }

  async kickPlayer(requesterId: string, targetId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const isHost = this.state.players.some((p) => p.id === requesterId && p.isHost);
      if (!isHost || requesterId === targetId) return;
      this.performKick(targetId, 'You were removed by the host.');
      this.broadcastSync();
    });
  }

  private performKick(targetId: string, reason: string): void {
    this.clearDisconnectTimer(targetId);
    const exists = this.state.players.some((p) => p.id === targetId);
    if (!exists) return;
    this.state.players = this.state.players.filter((p) => p.id !== targetId);
    if (this.state.players.length > 0 && !this.state.players.some((p) => p.isHost)) {
      this.state.players[0].isHost = true;
    }
    this.io.to(targetId).emit('room:kicked', reason);
  }

  async sendChat(playerId: string, rawText: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const text = rawText.trim().slice(0, 280);
      const sender = this.state.players.find((p) => p.id === playerId);
      if (!text || !sender) return;

      let channel: ChatChannel = 'PUBLIC';
      if (this.state.status === 'IN_GAME' && this.gameState) {
        const snap = this.engine.getPhaseSnapshot(this.gameState);
        const perms = snap.voiceMatrix[playerId];
        if (perms?.isGhostChannel) {
          channel = 'GHOST';
        } else if (snap.phaseName.startsWith('NIGHT_')) {
          if (snap.phaseName === 'NIGHT_MAFIA' && (perms?.canSpeakTo.length ?? 0) > 0) {
            channel = 'MAFIA';
          } else {
            return;
          }
        }
      }

      this.chatLog.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: sender.id,
        senderName: sender.name,
        text,
        channel,
        timestamp: Date.now(),
      });
      if (this.chatLog.length > 80) this.chatLog.shift();
      this.broadcastSync(false);
    });
  }

  async createKickPoll(requesterId: string, targetId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const requester = this.state.players.find((p) => p.id === requesterId);
      const target = this.state.players.find((p) => p.id === targetId);
      if (!requester || !target || requesterId === targetId) return;

      this.activePoll = {
        id: `poll-${Date.now()}`,
        kind: 'KICK',
        question: `Vote to kick ${target.name}?`,
        targetPlayerId: target.id,
        options: ['Kick Out', 'Keep in Room'],
        votes: { [requesterId]: 0 },
        createdBy: requester.name,
        expiresAt: Date.now() + 25_000,
        resolved: false,
      };
      this.evaluatePoll();
      this.broadcastSync(false);
    });
  }

  async createCustomPoll(requesterId: string, question: string, options: string[]): Promise<void> {
    return this.queue.enqueue(async () => {
      const requester = this.state.players.find((p) => p.id === requesterId);
      const cleanOpts = options.map((o) => o.trim()).filter(Boolean).slice(0, 4);
      if (!requester || !question.trim() || cleanOpts.length < 2) return;

      this.activePoll = {
        id: `poll-${Date.now()}`,
        kind: 'CUSTOM',
        question: question.trim().slice(0, 100),
        options: cleanOpts,
        votes: {},
        createdBy: requester.name,
        expiresAt: Date.now() + 30_000,
        resolved: false,
      };
      this.broadcastSync(false);
    });
  }

  async votePoll(playerId: string, optionIndex: number): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.activePoll || this.activePoll.resolved) return;
      if (optionIndex < 0 || optionIndex >= this.activePoll.options.length) return;
      if (!this.state.players.some((p) => p.id === playerId)) return;

      this.activePoll.votes[playerId] = optionIndex;
      this.evaluatePoll();
      this.broadcastSync(false);
    });
  }

  private evaluatePoll(): void {
    const poll = this.activePoll;
    if (!poll || poll.resolved) return;
    const totalPlayers = this.state.players.length;
    const majority = Math.floor(totalPlayers / 2) + 1;

    const counts = poll.options.map((_, idx) =>
      Object.values(poll.votes).filter((v) => v === idx).length
    );

    if (poll.kind === 'KICK' && poll.targetPlayerId) {
      if (counts[0] >= majority) {
        poll.resolved = true;
        poll.resultText = 'Majority voted YES — player removed.';
        this.performKick(poll.targetPlayerId, 'Voted out of the room by players.');
      } else if (counts[1] >= majority) {
        poll.resolved = true;
        poll.resultText = 'Majority voted NO — player stays.';
      }
    } else if (Object.keys(poll.votes).length >= totalPlayers) {
      poll.resolved = true;
      const max = Math.max(...counts);
      const winnerIdx = counts.indexOf(max);
      poll.resultText = `Winner: ${poll.options[winnerIdx]}`;
    }
  }

  async stopToLobby(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const allowed = this.state.players.some(
        (p) => p.id === requesterId && (p.isHost || p.isConductor)
      );
      if (!allowed) return;
      if (this.phaseTimer) clearTimeout(this.phaseTimer);
      this.gameState = null;
      this.state.status = 'LOBBY';
      this.broadcastSync();
    });
  }

  async toggleMute(playerId: string, isMuted: boolean): Promise<void> {
    return this.queue.enqueue(async () => {
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) return;
      player.isMuted = isMuted;
      this.broadcastSync(false);
    });
  }

  async updateSettings(
    requesterId: string,
    settings: {
      conductorMode?: ConductorMode;
      theme?: ThemeId;
      mafiaSettings?: Partial<MafiaSettings>;
    }
  ): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost)) return;
      if (settings.theme) this.state.theme = settings.theme;
      if (settings.conductorMode) {
        this.state.conductorMode = settings.conductorMode;
        if (settings.conductorMode === 'SYSTEM') {
          this.state.players.forEach((p) => (p.isConductor = false));
        }
      }
      if (settings.mafiaSettings) {
        this.state.mafiaSettings = {
          ...this.state.mafiaSettings,
          ...settings.mafiaSettings,
        };
      }
      this.broadcastSync(false);
    });
  }

  async claimConductor(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY' || this.state.conductorMode !== 'HUMAN') return;
      this.state.players.forEach((p) => (p.isConductor = p.id === requesterId));
      this.broadcastSync(false);
    });
  }

  async startGame(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const host = this.state.players.find((p) => p.id === requesterId && p.isHost);
      if (!host) throw new Error('Only the host can start the game');
      const conductor = this.state.players.find((p) => p.isConductor);
      if (this.state.conductorMode === 'HUMAN' && !conductor) {
        throw new Error('Someone must claim the Conductor crown first');
      }
      const conductorId = this.state.conductorMode === 'HUMAN' ? (conductor?.id ?? null) : null;
      const activeIds = this.state.players.filter((p) => p.id !== conductorId).map((p) => p.id);
      if (activeIds.length < this.engine.minPlayers) {
        throw new Error(`Need at least ${this.engine.minPlayers} active players`);
      }
      this.gameState = await this.engine.initGame(activeIds, conductorId, this.state.mafiaSettings);
      this.state.status = 'IN_GAME';
      this.schedulePhaseTimer();
      this.broadcastSync();
    });
  }

  async handleGameAction(playerId: string, action: unknown): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'IN_GAME') return;
      this.gameState = await this.engine.handleAction(this.gameState, playerId, action);
      this.schedulePhaseTimer();
      this.broadcastSync();
    });
  }

  async advancePhase(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const isConductor = this.state.players.some((p) => p.id === requesterId && p.isConductor);
      if (!isConductor || this.state.status !== 'IN_GAME') return;
      this.gameState = await this.engine.onTimerExpire(this.gameState);
      this.broadcastSync();
    });
  }

  private schedulePhaseTimer(): void {
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    const snapshot = this.engine.getPhaseSnapshot(this.gameState);
    if (!snapshot.endsAt) return;
    const delayMs = Math.max(0, snapshot.endsAt - Date.now());
    this.phaseTimer = setTimeout(() => {
      void this.queue.enqueue(async () => {
        this.gameState = await this.engine.onTimerExpire(this.gameState);
        this.schedulePhaseTimer();
        this.broadcastSync();
      });
    }, delayMs);
  }

  broadcastSync(notifyVoice = true): void {
    const phase = this.gameState ? this.engine.getPhaseSnapshot(this.gameState) : null;
    if (notifyVoice && this.onVoiceMatrixChanged) {
      this.onVoiceMatrixChanged(this.state.code, this.getVoiceMatrix());
    }

    for (const player of this.state.players) {
      const view = this.gameState
        ? (this.engine.sanitizeForPlayer(this.gameState, player.id) as {
            myRole?: string;
            isAlive?: boolean;
          })
        : null;

      const visibleChat = this.chatLog.filter((m) => {
        if (m.channel === 'PUBLIC') return true;
        if (this.state.status !== 'IN_GAME' || !view) return true;
        if (m.channel === 'MAFIA') return view.myRole === 'MAFIA' || view.myRole === 'CONDUCTOR';
        if (m.channel === 'GHOST') return !view.isAlive || view.myRole === 'CONDUCTOR';
        return false;
      });

      this.io.to(player.id).emit('room:sync', {
        room: this.state,
        phase,
        gameView: view,
        chat: visibleChat,
        poll: this.activePoll,
      });
      if (notifyVoice) this.io.to(player.id).emit('voice:matrixUpdated');
    }
  }
}