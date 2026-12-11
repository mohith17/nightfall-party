import { Server } from 'socket.io';
import {
  ChatChannel,
  ChatMessage,
  ClientToServerEvents,
  ConductorMode,
  IGameEngine,
  MafiaSettings,
  MatchRecapPayload,
  PartyStateSnapshot,
  Player,
  RecapPlayerAward,
  RoomPoll,
  RoomState,
  ServerToClientEvents,
  SoundCueId,
  ThemeId,
  VoicePermissions,
} from '@nightfall/shared';
import { AsyncRoomQueue } from './AsyncRoomQueue.js';

export class RoomInstance {
  public readonly queue = new AsyncRoomQueue();
  public state: RoomState;
  private gameState: unknown = null;
  private phaseTimer: NodeJS.Timeout | null = null;
  private delayedVoiceTimers: NodeJS.Timeout[] = [];
  private disconnectTimers = new Map<string, NodeJS.Timeout>();
  private chatLog: ChatMessage[] = [];
  private activePoll: RoomPoll | null = null;

  // Party & Telemetry State
  private lastPhaseName = '';
  private recapSentForCurrentGame = false;
  private susVotes = new Map<string, Set<string>>();
  private totalSusReceived = new Map<string, number>();
  private speakingMs = new Map<string, number>();
  private ghostOmenVotes = new Map<string, string>();
  private ghostHauntUsedThisPhase = false;
  private soundCooldowns = new Map<string, number>();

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

  private getMohhHostId(): string | null {
    const host = this.state.players.find(
      (p) => p.isHost && p.name.trim().toLowerCase() === 'mohh'
    );
    return host ? host.id : null;
  }

  private syncEngineHostShield(): void {
    if (!this.gameState) return;
    const engineWithShield = this.engine as IGameEngine & {
      syncProtectedHost?: (state: unknown, hostId: string | null) => void;
    };
    engineWithShield.syncProtectedHost?.(this.gameState, this.getMohhHostId());
  }

  getVoiceMatrix(): Record<string, VoicePermissions> {
    if (this.state.status === 'IN_GAME' && this.gameState) {
      const snap = this.engine.getPhaseSnapshot(this.gameState);
      const matrix: Record<string, VoicePermissions> = {};
      for (const [id, perms] of Object.entries(snap.voiceMatrix)) {
        matrix[id] = {
          canSpeakTo: [...perms.canSpeakTo],
          canHearFrom: [...perms.canHearFrom],
          isGhostChannel: perms.isGhostChannel,
        };
      }

      // Link same-role teammates when 2+ alive players share the active night stage
      const roleByPhase: Record<string, string> = {
        NIGHT_MAFIA: 'MAFIA',
        NIGHT_DOCTOR: 'DOCTOR',
        NIGHT_DETECTIVE: 'DETECTIVE',
      };
      const activeRole = roleByPhase[snap.phaseName];
      if (activeRole) {
        const activeGroupIds: string[] = [];
        for (const p of this.state.players) {
          const view = this.engine.sanitizeForPlayer(this.gameState, p.id) as {
            myRole?: string;
            isAlive?: boolean;
          } | null;
          if (view?.isAlive && view.myRole === activeRole) {
            activeGroupIds.push(p.id);
          }
        }

        if (activeGroupIds.length >= 2) {
          for (const memberId of activeGroupIds) {
            const teammates = activeGroupIds.filter((id) => id !== memberId);
            const existing = matrix[memberId] ?? {
              canSpeakTo: [],
              canHearFrom: [],
              isGhostChannel: false,
            };
            matrix[memberId] = {
              ...existing,
              canSpeakTo: Array.from(new Set([...existing.canSpeakTo, ...teammates])),
              canHearFrom: Array.from(new Set([...existing.canHearFrom, ...teammates])),
            };
          }
        }
      }

      return matrix;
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

  private buildPartySnapshot(): PartyStateSnapshot {
    const susVotesObj: Record<string, string[]> = {};
    for (const [targetId, accusers] of this.susVotes.entries()) {
      if (accusers.size > 0) susVotesObj[targetId] = Array.from(accusers);
    }
    return {
      susVotes: susVotesObj,
      ghostOmenVotes: Object.fromEntries(this.ghostOmenVotes.entries()),
      ghostHauntUsed: this.ghostHauntUsedThisPhase,
    };
  }

  private clearDelayedVoiceTimers(): void {
    for (const t of this.delayedVoiceTimers) clearTimeout(t);
    this.delayedVoiceTimers = [];
  }

  private scheduleDelayedVoiceResync(): void {
    if (!this.onVoiceMatrixChanged) return;
    this.clearDelayedVoiceTimers();

    for (const delayMs of [800, 2800]) {
      const timer = setTimeout(() => {
        this.onVoiceMatrixChanged?.(this.state.code, this.getVoiceMatrix());
      }, delayMs);
      this.delayedVoiceTimers.push(timer);
    }
  }

  async addPlayer(player: Player): Promise<void> {
    return this.queue.enqueue(async () => {
      const existing = this.state.players.find((p) => p.id === player.id);
      if (existing) {
        this.clearDisconnectTimer(player.id);
        existing.isConnected = true;
        existing.name = player.name;
        this.syncEngineHostShield();
        this.broadcastSync(true, 'player-reconnected');
        return;
      }
      if (this.state.status !== 'LOBBY') throw new Error('Game already started');
      if (this.state.players.length >= this.state.maxPlayers) throw new Error('Room is full');
      this.state.players.push(player);
      this.broadcastSync(true, 'player-joined');
    });
  }

  async reconnectPlayer(playerId: string): Promise<boolean> {
    return this.queue.enqueue(async () => {
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) return false;
      this.clearDisconnectTimer(playerId);
      player.isConnected = true;
      this.broadcastSync(true, 'player-reconnected');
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
      this.susVotes.delete(playerId);
      this.ghostOmenVotes.delete(playerId);

      if (this.state.players.length === 0) {
        if (this.phaseTimer) clearTimeout(this.phaseTimer);
        this.clearDelayedVoiceTimers();
        return true;
      }

      if (removed.isHost) {
        this.state.players[0].isHost = true;
        this.syncEngineHostShield();
      }
      this.broadcastSync(true, 'player-left');
      return false;
    });
  }

  async transferHost(requesterId: string, targetId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (requesterId === targetId) return;
      const currentHost = this.state.players.find((p) => p.id === requesterId && p.isHost);
      const nextHost = this.state.players.find((p) => p.id === targetId);
      if (!currentHost || !nextHost) return;
      currentHost.isHost = false;
      nextHost.isHost = true;
      this.syncEngineHostShield();
      this.broadcastSync(false);
    });
  }

  async kickPlayer(requesterId: string, targetId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const isHost = this.state.players.some((p) => p.id === requesterId && p.isHost);
      if (!isHost || requesterId === targetId) return;
      this.performKick(targetId, 'You were removed by the host.');
      this.broadcastSync(true, 'player-kicked');
    });
  }

  private performKick(targetId: string, reason: string): void {
    this.clearDisconnectTimer(targetId);
    const exists = this.state.players.some((p) => p.id === targetId);
    if (!exists) return;
    this.state.players = this.state.players.filter((p) => p.id !== targetId);
    this.susVotes.delete(targetId);
    if (this.state.players.length > 0 && !this.state.players.some((p) => p.isHost)) {
      this.state.players[0].isHost = true;
      this.syncEngineHostShield();
    }
    this.io.to(targetId).emit('room:kicked', reason);
  }

  // --- Interactive Party Handlers ---

  recordSpeaking(playerId: string, deltaMs: number): void {
    if (this.state.status !== 'IN_GAME') return;
    const safeDelta = Math.min(Math.max(0, deltaMs), 10_000);
    this.speakingMs.set(playerId, (this.speakingMs.get(playerId) ?? 0) + safeDelta);
  }

  sendReaction(playerId: string, rawEmoji: string): void {
    const sender = this.state.players.find((p) => p.id === playerId);
    const allowed = new Set(['🧢', '👀', '💀', '🚨', '👏', '🔥']);
    if (!sender || !allowed.has(rawEmoji)) return;

    for (const p of this.state.players) {
      this.io.to(p.id).emit('party:reaction', {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderName: sender.name,
        emoji: rawEmoji,
      });
    }
  }

  triggerSoundCue(playerId: string, cue: SoundCueId): void {
    const sender = this.state.players.find((p) => p.id === playerId);
    if (!sender) return;
    const now = Date.now();
    const lastUsed = this.soundCooldowns.get(playerId) ?? 0;
    if (now - lastUsed < 3000) return;
    this.soundCooldowns.set(playerId, now);

    for (const p of this.state.players) {
      this.io.to(p.id).emit('party:soundCue', {
        senderName: sender.name,
        cue,
      });
    }
  }

  async toggleSus(requesterId: string, targetId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'IN_GAME' || requesterId === targetId) return;
      if (!this.state.players.some((p) => p.id === requesterId)) return;
      if (!this.state.players.some((p) => p.id === targetId)) return;

      const set = this.susVotes.get(targetId) ?? new Set<string>();
      if (set.has(requesterId)) {
        set.delete(requesterId);
      } else {
        set.add(requesterId);
        this.totalSusReceived.set(targetId, (this.totalSusReceived.get(targetId) ?? 0) + 1);
      }
      this.susVotes.set(targetId, set);
      this.broadcastSync(false);
    });
  }

  async voteGhostOmen(ghostId: string, omen: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'IN_GAME' || !this.gameState || this.ghostHauntUsedThisPhase) return;
      const snap = this.engine.getPhaseSnapshot(this.gameState);
      if (!snap.voiceMatrix[ghostId]?.isGhostChannel) return;

      const allowedOmens = new Set(['BETRAYAL', 'LIAR', 'WATCH OUT', 'INNOCENT']);
      if (!allowedOmens.has(omen)) return;

      this.ghostOmenVotes.set(ghostId, omen);

      const totalGhosts = Object.values(snap.voiceMatrix).filter((v) => v.isGhostChannel).length;
      const needed = Math.max(1, Math.ceil(totalGhosts / 2));

      const counts = new Map<string, number>();
      for (const v of this.ghostOmenVotes.values()) {
        counts.set(v, (counts.get(v) ?? 0) + 1);
      }

      for (const [chosenOmen, count] of counts.entries()) {
        if (count >= needed) {
          this.ghostHauntUsedThisPhase = true;
          for (const p of this.state.players) {
            this.io.to(p.id).emit('party:ghostOmen', {
              omen: chosenOmen,
              castByCount: count,
            });
          }
          break;
        }
      }

      this.broadcastSync(false);
    });
  }

  private emitMatchRecap(): void {
    if (this.recapSentForCurrentGame || !this.gameState) return;
    this.recapSentForCurrentGame = true;

    const rawPlayers = this.state.players.map((p) => {
      const view = this.engine.sanitizeForPlayer(this.gameState, p.id) as {
        myRole?: string;
        isAlive?: boolean;
      } | null;
      return {
        playerId: p.id,
        playerName: p.name,
        role: view?.myRole ?? 'VILLAGER',
        isAlive: view?.isAlive ?? true,
        susCount: this.totalSusReceived.get(p.id) ?? 0,
        speakingSeconds: Math.round((this.speakingMs.get(p.id) ?? 0) / 1000),
      };
    });

    const topYapper = [...rawPlayers].sort((a, b) => b.speakingSeconds - a.speakingSeconds)[0];
    const topSus = [...rawPlayers].sort((a, b) => b.susCount - a.susCount)[0];

    const awards: RecapPlayerAward[] = rawPlayers.map((rp) => {
      let awardTitle = 'Town Citizen';
      let awardBadge = '🏘️';

      if (rp.role === 'CONDUCTOR') {
        awardTitle = 'Game Master';
        awardBadge = '👑';
      } else if (rp.role === 'MAFIA' && rp.isAlive) {
        awardTitle = 'Master Gaslighter';
        awardBadge = '🎭';
      } else if (rp.role === 'MAFIA' && !rp.isAlive) {
        awardTitle = 'Exposed Syndicate';
        awardBadge = '🕵️';
      } else if (topYapper && topYapper.playerId === rp.playerId && rp.speakingSeconds >= 5) {
        awardTitle = 'Certified Yapper';
        awardBadge = '🎙️';
      } else if (topSus && topSus.playerId === rp.playerId && rp.susCount >= 2) {
        awardTitle = 'Public Enemy #1';
        awardBadge = '👀';
      } else if (rp.role === 'DOCTOR' && rp.isAlive) {
        awardTitle = 'Guardian Angel';
        awardBadge = '🩺';
      } else if (rp.role === 'DETECTIVE') {
        awardTitle = 'Sherlock Vibes';
        awardBadge = '🔍';
      } else if (!rp.isAlive) {
        awardTitle = 'Fallen Hero';
        awardBadge = '💀';
      } else {
        awardTitle = 'Clutch Survivor';
        awardBadge = '🛡️';
      }

      return {
        ...rp,
        awardTitle,
        awardBadge,
      };
    });

    const mafiaAlive = rawPlayers.some((p) => p.role === 'MAFIA' && p.isAlive);
    const payload: MatchRecapPayload = {
      headline: mafiaAlive ? 'Mafia Controlled the Night!' : 'Town Unmasked the Syndicate!',
      players: awards,
    };

    for (const p of this.state.players) {
      this.io.to(p.id).emit('party:recap', payload);
    }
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
      this.emitMatchRecap();
      this.gameState = null;
      this.state.status = 'LOBBY';
      this.susVotes.clear();
      this.ghostOmenVotes.clear();
      this.ghostHauntUsedThisPhase = false;
      this.broadcastSync(true, 'lobby-reset');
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

      this.recapSentForCurrentGame = false;
      this.lastPhaseName = '';
      this.susVotes.clear();
      this.totalSusReceived.clear();
      this.speakingMs.clear();
      this.ghostOmenVotes.clear();
      this.ghostHauntUsedThisPhase = false;

      this.gameState = await this.engine.initGame(activeIds, conductorId, this.state.mafiaSettings);
      this.syncEngineHostShield();
      this.state.status = 'IN_GAME';
      this.schedulePhaseTimer();
      this.broadcastSync(true, 'game-started');
    });
  }

  async handleGameAction(playerId: string, action: unknown): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'IN_GAME') return;
      this.gameState = await this.engine.handleAction(this.gameState, playerId, action);
      this.schedulePhaseTimer();
      this.broadcastSync(true, 'phase-updated');
    });
  }

  async advancePhase(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const isConductor = this.state.players.some((p) => p.id === requesterId && p.isConductor);
      if (!isConductor || this.state.status !== 'IN_GAME') return;
      this.gameState = await this.engine.onTimerExpire(this.gameState);
      this.broadcastSync(true, 'phase-advanced');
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
        this.broadcastSync(true, 'phase-timer');
      });
    }, delayMs);
  }

  broadcastSync(notifyVoice = true, resyncReason = 'state-sync'): void {
    const phase = this.gameState ? this.engine.getPhaseSnapshot(this.gameState) : null;

    const currentPhaseName = phase?.phaseName ?? 'LOBBY';
    const phaseChanged = currentPhaseName !== this.lastPhaseName;
    if (phaseChanged) {
      this.lastPhaseName = currentPhaseName;
      this.susVotes.clear();
      this.ghostOmenVotes.clear();
      this.ghostHauntUsedThisPhase = false;

      if (/OVER|WIN|END/i.test(currentPhaseName)) {
        this.emitMatchRecap();
      }
    }

    const shouldAutoResync = notifyVoice || phaseChanged;

    if (shouldAutoResync && this.onVoiceMatrixChanged) {
      this.onVoiceMatrixChanged(this.state.code, this.getVoiceMatrix());
      this.scheduleDelayedVoiceResync();
    }

    const partySnapshot = this.buildPartySnapshot();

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
        party: partySnapshot,
      });
      if (shouldAutoResync) {
        this.io.to(player.id).emit('voice:matrixUpdated');
        this.io.to(player.id).emit('voice:autoResync', phaseChanged ? currentPhaseName : resyncReason);
      }
    }
  }
}