import { Server } from 'socket.io';
import {
  ChaosMutatorId,
  ChatChannel,
  ClientToServerEvents,
  ConductorMode,
  IGameEngine,
  MafiaSettings,
  Player,
  RoomState,
  ServerToClientEvents,
  SoundCueId,
  ThemeId,
  VoiceHealthStatus,
  VoicePermissions,
} from '@nightfall/shared';
import { AsyncRoomQueue } from './AsyncRoomQueue.js';
import { computeRoomVoiceMatrix } from './RoomVoiceMatrix.js';
import { RoomChatAndPollManager } from './RoomChatAndPollManager.js';
import { RoomPartyManager } from './RoomPartyManager.js';

export class RoomInstance {
  public readonly queue = new AsyncRoomQueue();
  public state: RoomState;
  private engine: IGameEngine;
  private gameState: unknown = null;
  private phaseTimer: NodeJS.Timeout | null = null;
  private disconnectTimers = new Map<string, NodeJS.Timeout>();
  private lastPhaseName = '';
  private readonly chatAndPolls = new RoomChatAndPollManager();
  private readonly party = new RoomPartyManager();

  constructor(
    code: string,
    host: Player,
    initialEngine: IGameEngine,
    private readonly resolveEngine: (gameId: string) => IGameEngine,
    private readonly io: Server<ClientToServerEvents, ServerToClientEvents>,
    private readonly onVoiceMatrixChanged?: (
      roomCode: string,
      matrix: Record<string, VoicePermissions>
    ) => void
  ) {
    this.engine = initialEngine;
    this.state = {
      code,
      gameId: initialEngine.gameId,
      theme: 'pastel-cream',
      conductorMode: 'SYSTEM',
      status: 'LOBBY',
      players: [{ ...host, inWaitingLounge: false, readyInLobby: true, voiceHealth: 'CONNECTING' }],
      maxPlayers: initialEngine.maxPlayers,
      mafiaSettings: {
        mafiaCount: 1,
        doctorCount: 1,
        detectiveCount: 1,
        debateSeconds: 90,
        nightSeconds: 25,
      },
    };
  }

  private syncEngineHostShield(): void {
    if (!this.gameState) return;
    const host = this.state.players.find((p) => p.isHost && p.name.trim().toLowerCase() === 'mohh');
    (this.engine as { syncProtectedHost?: (s: unknown, id: string | null) => void })
      .syncProtectedHost?.(this.gameState, host ? host.id : null);
  }

  private getAlivePlayerIds(): string[] {
    if (!this.gameState) {
      return this.state.players.filter((p) => !p.inWaitingLounge).map((p) => p.id);
    }
    return this.state.players
      .filter((p) => {
        if (p.inWaitingLounge) return false;
        const view = this.engine.sanitizeForPlayer(this.gameState, p.id) as {
          isAlive?: boolean;
          myRole?: string;
        } | null;
        return Boolean((view?.isAlive ?? true) && view?.myRole !== 'CONDUCTOR');
      })
      .map((p) => p.id);
  }

  getVoiceMatrix(): Record<string, VoicePermissions> {
    const phaseName = this.gameState ? this.engine.getPhaseSnapshot(this.gameState).phaseName : 'LOBBY';
    const spotlightId = this.party.getSpotlightPlayerId(
      this.state.status === 'IN_GAME',
      phaseName,
      this.getAlivePlayerIds()
    );
    return computeRoomVoiceMatrix(this.state.status, this.state.players, this.engine, this.gameState, spotlightId);
  }

  async switchGame(requesterId: string, nextGameId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY' || this.state.gameId === nextGameId) return;
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost)) return;
      const nextEngine = this.resolveEngine(nextGameId);
      if (this.state.players.length > nextEngine.maxPlayers) {
        this.io
          .to(requesterId)
          .emit(
            'room:error',
            `Cannot switch: room has ${this.state.players.length} players (max ${nextEngine.maxPlayers} for this mode).`
          );
        return;
      }
      this.engine = nextEngine;
      this.state.gameId = nextEngine.gameId;
      this.state.maxPlayers = nextEngine.maxPlayers;
      if (nextGameId !== 'mafia') this.party.chaosMutator = 'NONE';
      const labels: Record<string, string> = {
        mafia: 'Nightfall: Mafia',
        undercover: 'Undercover: Word Bluff',
        avalon: 'Secret Council',
        wavelength: 'Vibe Dial',
      };
      this.chatAndPolls.pushSystemMessage('🎮 Arena', `Host switched the lobby game to ${labels[nextGameId] ?? nextGameId}.`);
      this.broadcastSync(false);
    });
  }

  async setChaosMutator(requesterId: string, mutator: ChaosMutatorId): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost)) return;
      this.party.chaosMutator = mutator;
      this.broadcastSync(false);
    });
  }

  async sendAnonymousWhisper(playerId: string, rawText: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'IN_GAME' || !this.gameState) return;
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player || player.inWaitingLounge) return;
      const view = this.engine.sanitizeForPlayer(this.gameState, playerId) as { isAlive?: boolean } | null;
      if (!view?.isAlive) return;
      const clean = this.party.consumeAnonymousWhisper(playerId, rawText);
      if (!clean) return;
      this.chatAndPolls.pushAnonymousWhisper(clean);
      this.broadcastSync(false);
    });
  }

  async addPlayer(player: Player): Promise<void> {
    return this.queue.enqueue(async () => {
      const cleanName = player.name.trim() || 'Guest';
      const normalized = cleanName.toLowerCase();
      if (this.state.players.some((p) => p.id !== player.id && p.name.trim().toLowerCase() === normalized)) {
        throw new Error(`Nickname "${cleanName}" is already taken in this lobby!`);
      }

      const existing = this.state.players.find((p) => p.id === player.id);
      if (existing) {
        this.clearDisconnectTimer(player.id);
        existing.isConnected = true;
        existing.name = cleanName;
        if (this.state.status === 'IN_GAME' && this.gameState) {
          const leftEarlier = (this.engine as { hasParticipantLeft?: (s: unknown, id: string) => boolean })
            .hasParticipantLeft?.(this.gameState, player.id);
          if (leftEarlier) existing.inWaitingLounge = true;
        }
        this.syncEngineHostShield();
        this.broadcastSync(true);
        return;
      }

      if (this.state.players.length >= this.state.maxPlayers) {
        throw new Error(`Room is full (${this.state.maxPlayers}/${this.state.maxPlayers})`);
      }
      this.state.players.push({
        ...player,
        name: cleanName,
        inWaitingLounge: this.state.status === 'IN_GAME',
        readyInLobby: true,
        voiceHealth: 'CONNECTING',
      });
      this.broadcastSync(true);
    });
  }

  async reconnectPlayer(playerId: string): Promise<boolean> {
    return this.queue.enqueue(async () => {
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) return false;
      this.clearDisconnectTimer(playerId);
      player.isConnected = true;
      this.broadcastSync(true);
      return true;
    });
  }

  markDisconnected(playerId: string, onEmptyRoom: () => void): void {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return;
    player.isConnected = false;
    this.broadcastSync(false);
    this.clearDisconnectTimer(playerId);
    const graceMs = this.state.status === 'IN_GAME' ? 45_000 : 15_000;
    const timer = setTimeout(() => {
      void this.removePlayer(playerId).then((isEmpty) => {
        if (isEmpty) onEmptyRoom();
      });
    }, graceMs);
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
      this.party.removePlayer(playerId);

      if (this.state.players.length === 0) {
        if (this.phaseTimer) clearTimeout(this.phaseTimer);
        this.party.stopSpotlightCycle();
        return true;
      }
      if (removed.isHost) {
        this.state.players[0].isHost = true;
        this.syncEngineHostShield();
      }
      if (this.state.status === 'IN_GAME' && this.gameState) {
        (this.engine as { onPlayerLeave?: (s: unknown, id: string) => void })
          .onPlayerLeave?.(this.gameState, playerId);
        if (this.engine.getPhaseSnapshot(this.gameState).phaseName === 'GAME_OVER' && this.phaseTimer) {
          clearTimeout(this.phaseTimer);
        }
        this.finalizeLobbyReturnIfAllReady();
      }
      this.broadcastSync(true);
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
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost) || requesterId === targetId) return;
      this.performKick(targetId, 'You were removed by the host.');
      this.broadcastSync(true);
    });
  }

  private performKick(targetId: string, reason: string): void {
    this.clearDisconnectTimer(targetId);
    if (!this.state.players.some((p) => p.id === targetId)) return;
    this.state.players = this.state.players.filter((p) => p.id !== targetId);
    this.party.removePlayer(targetId);
    if (this.state.players.length > 0 && !this.state.players.some((p) => p.isHost)) {
      this.state.players[0].isHost = true;
      this.syncEngineHostShield();
    }
    this.io.to(targetId).emit('room:kicked', reason);
  }

  async returnToLobby(playerId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) return;
      player.readyInLobby = true;
      this.finalizeLobbyReturnIfAllReady();
      this.broadcastSync(false);
    });
  }

  async bringAllToLobby(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost)) return;
      this.state.players.forEach((p) => (p.readyInLobby = true));
      this.finalizeLobbyReturnIfAllReady();
      this.broadcastSync(false);
    });
  }

  private finalizeLobbyReturnIfAllReady(): void {
    if (this.state.status !== 'IN_GAME' || !this.gameState) return;
    if (this.engine.getPhaseSnapshot(this.gameState).phaseName !== 'GAME_OVER') return;
    if (this.state.players.every((p) => !p.isConnected || p.readyInLobby !== false)) {
      this.gameState = null;
      this.state.status = 'LOBBY';
      this.state.players.forEach((p) => {
        p.inWaitingLounge = false;
        p.readyInLobby = true;
      });
      this.party.resetForNewMatch();
    }
  }

  async reportVoiceHealth(playerId: string, status: VoiceHealthStatus): Promise<void> {
    return this.queue.enqueue(async () => {
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player || player.voiceHealth === status) return;
      player.voiceHealth = status;
      this.broadcastSync(false);
    });
  }

  nudgePlayerVoice(requesterId: string, targetId: string): void {
    const sender = this.state.players.find((p) => p.id === requesterId);
    const target = this.state.players.find((p) => p.id === targetId);
    if (sender && target && requesterId !== targetId) {
      this.io.to(target.id).emit('voice:nudged', { fromName: sender.name });
    }
  }

  recordSpeaking(playerId: string, deltaMs: number): void {
    if (this.state.status === 'IN_GAME') this.party.recordSpeaking(playerId, deltaMs);
  }

  sendReaction(playerId: string, emoji: string): void {
    const sender = this.state.players.find((p) => p.id === playerId);
    if (sender) this.party.sendReaction(this.io, this.state.players, sender, emoji);
  }

  triggerSoundCue(playerId: string, cue: SoundCueId): void {
    const sender = this.state.players.find((p) => p.id === playerId);
    if (sender && !sender.inWaitingLounge) this.party.triggerSoundCue(this.io, this.state.players, sender, cue);
  }

  async toggleSus(requesterId: string, targetId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'IN_GAME' || requesterId === targetId) return;
      const sender = this.state.players.find((p) => p.id === requesterId);
      if (!sender || sender.inWaitingLounge) return;
      if (!this.state.players.some((p) => p.id === targetId && !p.inWaitingLounge)) return;
      this.party.toggleSus(requesterId, targetId);
      this.broadcastSync(false);
    });
  }

  async voteGhostOmen(ghostId: string, omen: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'IN_GAME' || !this.gameState) return;
      const player = this.state.players.find((p) => p.id === ghostId);
      if (!player || player.inWaitingLounge) return;
      if (this.party.voteGhostOmen(this.io, this.state.players, this.getVoiceMatrix(), ghostId, omen)) {
        this.broadcastSync(false);
      }
    });
  }

  async sendChat(playerId: string, rawText: string, requestedChannel?: ChatChannel): Promise<void> {
    return this.queue.enqueue(async () => {
      const sender = this.state.players.find((p) => p.id === playerId);
      if (!sender) return;
      const inGame = this.state.status === 'IN_GAME' && Boolean(this.gameState);
      const phaseName = inGame ? this.engine.getPhaseSnapshot(this.gameState).phaseName : 'LOBBY';
      const view =
        inGame && !sender.inWaitingLounge
          ? (this.engine.sanitizeForPlayer(this.gameState, playerId) as { myRole?: string; isAlive?: boolean })
          : null;
      if (this.chatAndPolls.addPlayerMessage(sender, rawText, requestedChannel, inGame, phaseName, view)) {
        this.broadcastSync(false);
      }
    });
  }

  async editChat(playerId: string, messageId: string, rawText: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.chatAndPolls.editMessage(playerId, messageId, rawText)) this.broadcastSync(false);
    });
  }

  async deleteChat(playerId: string, messageId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const requester = this.state.players.find((p) => p.id === playerId);
      if (requester && this.chatAndPolls.deleteMessage(requester, messageId)) this.broadcastSync(false);
    });
  }

  async createKickPoll(requesterId: string, targetId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const req = this.state.players.find((p) => p.id === requesterId);
      const target = this.state.players.find((p) => p.id === targetId);
      if (!req || !target || requesterId === targetId) return;
      const kickedId = this.chatAndPolls.createKickPoll(req, target, this.state.players.length);
      if (kickedId) this.performKick(kickedId, 'Voted out of the room by players.');
      this.broadcastSync(Boolean(kickedId));
    });
  }

  async createCustomPoll(requesterId: string, question: string, options: string[]): Promise<void> {
    return this.queue.enqueue(async () => {
      const req = this.state.players.find((p) => p.id === requesterId);
      if (req && this.chatAndPolls.createCustomPoll(req, question, options)) this.broadcastSync(false);
    });
  }

  async votePoll(playerId: string, optionIndex: number): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.state.players.some((p) => p.id === playerId)) return;
      const kickedId = this.chatAndPolls.votePoll(playerId, optionIndex, this.state.players.length);
      if (kickedId) this.performKick(kickedId, 'Voted out of the room by players.');
      this.broadcastSync(Boolean(kickedId));
    });
  }

  async stopToLobby(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.state.players.some((p) => p.id === requesterId && (p.isHost || p.isConductor))) return;
      if (this.phaseTimer) clearTimeout(this.phaseTimer);
      this.party.stopSpotlightCycle();
      this.party.emitRecapIfNeeded(this.io, this.state.gameId, this.state.players, this.engine, this.gameState);
      this.gameState = null;
      this.state.status = 'LOBBY';
      this.state.players.forEach((p) => {
        p.inWaitingLounge = false;
        p.readyInLobby = true;
      });
      this.party.resetForNewMatch();
      this.broadcastSync(true);
    });
  }

  async toggleMute(playerId: string, isMuted: boolean): Promise<void> {
    return this.queue.enqueue(async () => {
      const player = this.state.players.find((p) => p.id === playerId);
      if (player) {
        player.isMuted = isMuted;
        this.broadcastSync(false);
      }
    });
  }

  async updateSettings(
    requesterId: string,
    settings: { conductorMode?: ConductorMode; theme?: ThemeId; mafiaSettings?: Partial<MafiaSettings> }
  ): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost)) return;
      if (settings.theme) this.state.theme = settings.theme;
      if (settings.conductorMode) {
        this.state.conductorMode = settings.conductorMode;
        if (settings.conductorMode === 'SYSTEM') this.state.players.forEach((p) => (p.isConductor = false));
      }
      if (settings.mafiaSettings) {
        this.state.mafiaSettings = { ...this.state.mafiaSettings, ...settings.mafiaSettings };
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
      if (this.state.players.some((p) => p.isConnected && p.readyInLobby === false)) {
        throw new Error('Waiting for all players to return to the lobby first');
      }
      const conductor = this.state.players.find((p) => p.isConductor);
      if (this.state.conductorMode === 'HUMAN' && !conductor) {
        throw new Error('Someone must claim the Conductor crown first');
      }

      this.state.players.forEach((p) => {
        p.inWaitingLounge = false;
        p.readyInLobby = true;
      });
      const conductorId = this.state.conductorMode === 'HUMAN' ? (conductor?.id ?? null) : null;
      const activeIds = this.state.players.filter((p) => p.id !== conductorId).map((p) => p.id);
      if (activeIds.length < this.engine.minPlayers) throw new Error(`Need at least ${this.engine.minPlayers} active players`);
      if (activeIds.length > this.engine.maxPlayers) {
        throw new Error(`${this.engine.gameId.toUpperCase()} supports up to ${this.engine.maxPlayers} players`);
      }

      this.lastPhaseName = '';
      this.party.resetForNewMatch();
      this.gameState = await this.engine.initGame(activeIds, conductorId, this.state.mafiaSettings);
      (this.engine as { syncPlayerNames?: (s: unknown, names: Record<string, string>) => void })
        .syncPlayerNames?.(this.gameState, Object.fromEntries(this.state.players.map((p) => [p.id, p.name])));
      this.syncEngineHostShield();
      (this.engine as { applyChaosMutator?: (s: unknown, m: ChaosMutatorId) => void })
        .applyChaosMutator?.(this.gameState, this.party.chaosMutator);

      this.state.status = 'IN_GAME';
      this.schedulePhaseTimer();
      this.broadcastSync(true);
    });
  }

  async handleGameAction(playerId: string, action: unknown): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'IN_GAME') return;
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player || player.inWaitingLounge) return;
      this.gameState = await this.engine.handleAction(this.gameState, playerId, action);
      this.schedulePhaseTimer();
      this.broadcastSync(true);
    });
  }

  async advancePhase(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.state.players.some((p) => p.id === requesterId && p.isConductor) || this.state.status !== 'IN_GAME') return;
      this.gameState = await this.engine.onTimerExpire(this.gameState);
      this.broadcastSync(true);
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
        this.broadcastSync(true);
      });
    }, delayMs);
  }

  broadcastSync(notifyVoice = true): void {
    const rawPhase = this.gameState ? this.engine.getPhaseSnapshot(this.gameState) : null;
    const currentPhaseName = rawPhase?.phaseName ?? 'LOBBY';
    const phaseChanged = currentPhaseName !== this.lastPhaseName;

    if (phaseChanged) {
      this.lastPhaseName = currentPhaseName;
      this.party.onPhaseTransition(currentPhaseName, () => {
        void this.queue.enqueue(async () => this.broadcastSync(true));
      });
      if (currentPhaseName === 'GAME_OVER' && this.state.gameId === 'mafia') {
        this.state.players.forEach((p) => {
          if (!p.inWaitingLounge) p.readyInLobby = false;
        });
      }
      if (/OVER|WIN|END/i.test(currentPhaseName)) {
        this.party.emitRecapIfNeeded(this.io, this.state.gameId, this.state.players, this.engine, this.gameState);
      }
    }

    const effectiveMatrix = this.getVoiceMatrix();
    const phase = rawPhase ? { ...rawPhase, voiceMatrix: effectiveMatrix } : null;
    const shouldSyncVoice = notifyVoice || phaseChanged;
    if (shouldSyncVoice && this.onVoiceMatrixChanged) {
      this.onVoiceMatrixChanged(this.state.code, effectiveMatrix);
    }

    const spotlightId = this.party.getSpotlightPlayerId(
      this.state.status === 'IN_GAME',
      currentPhaseName,
      this.getAlivePlayerIds()
    );
    const partySnapshot = this.party.buildPartySnapshot();
    const chaosSnapshot = this.party.buildChaosSnapshot(spotlightId);

    for (const player of this.state.players) {
      const view =
        this.gameState && !player.inWaitingLounge
          ? (this.engine.sanitizeForPlayer(this.gameState, player.id) as { myRole?: string; isAlive?: boolean })
          : null;

      this.io.to(player.id).emit('room:sync', {
        room: this.state,
        phase,
        gameView: view,
        chat: this.chatAndPolls.getVisibleChatFor(player, this.state.status === 'IN_GAME', currentPhaseName, view),
        poll: this.chatAndPolls.activePoll,
        party: partySnapshot,
        chaos: chaosSnapshot,
      });
      if (shouldSyncVoice) this.io.to(player.id).emit('voice:matrixUpdated');
    }
  }
}