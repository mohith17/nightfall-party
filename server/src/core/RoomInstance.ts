import { Server } from 'socket.io';
import {
  ChaosMutatorId,
  ChatChannel,
  ClientToServerEvents,
  ConductorMode,
  DuoGameId,
  IcebreakerMood,
  IGameEngine,
  MafiaSettings,
  Player,
  RoomState,
  ServerToClientEvents,
  SoundCueId,
  ThemeId,
  VoiceHealthStatus,
  VoicePermissions,
  MatchRecapPayload,
} from '@nightfall/shared';
import { AsyncRoomQueue } from './AsyncRoomQueue.js';
import { computeRoomVoiceMatrix } from './RoomVoiceMatrix.js';
import { RoomChatAndPollManager } from './RoomChatAndPollManager.js';
import { RoomPartyManager } from './RoomPartyManager.js';
import { RoomLoungeManager } from './RoomLoungeManager.js';
import { RoomDuoManager } from './RoomDuoManager.js';
import { DuoRegistry } from '../duo/DuoRegistry.js';
import {
  createInitialRoomState,
  CreateRoomOptions,
  emitPersonalizedRoomSync,
  GAME_LABELS,
  getAlivePlayerIds,
  reclaimReservedAdminName,
  syncHostShieldToEngine,
} from './RoomLifecycleHelper.js';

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
  private readonly lounge = new RoomLoungeManager();
  private readonly duo = new RoomDuoManager(new DuoRegistry(), () => {
    void this.queue.enqueue(async () => this.broadcastSync(false));
  });

  constructor(
    code: string,
    host: Player,
    initialEngine: IGameEngine,
    private readonly resolveEngine: (gameId: string) => IGameEngine,
    private readonly io: Server<ClientToServerEvents, ServerToClientEvents>,
    private readonly onVoiceMatrixChanged?: (
      roomCode: string,
      matrix: Record<string, VoicePermissions>
    ) => void,
    options: CreateRoomOptions = {},
    private readonly onMatchCompleted?: (
      roomCode: string,
      gameId: string,
      recap: MatchRecapPayload
    ) => void
  ) {
    this.engine = initialEngine;
    this.state = createInitialRoomState(code, host, initialEngine, options);
    this.lounge.ensurePlayerInMain(host.id);
  }

  getVoiceMatrix(): Record<string, VoicePermissions> {
    const phaseName = this.gameState ? this.engine.getPhaseSnapshot(this.gameState).phaseName : 'LOBBY';
    const aliveIds = getAlivePlayerIds(this.state.players, this.engine, this.gameState);
    const spotlightId = this.party.getSpotlightPlayerId(this.state.status === 'IN_GAME', phaseName, aliveIds);
    return computeRoomVoiceMatrix(
      this.state.status,
      this.state.players,
      this.engine,
      this.gameState,
      spotlightId,
      this.lounge.getPlayerSpacesMap()
    );
  }

  async switchGame(requesterId: string, nextGameId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY' || this.state.gameId === nextGameId) return;
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost)) return;
      const nextEngine = this.resolveEngine(nextGameId);
      if (this.state.players.length > nextEngine.maxPlayers) {
        this.io
          .to(requesterId)
          .emit('room:error', `Cannot switch: room has ${this.state.players.length} players (max ${nextEngine.maxPlayers}).`);
        return;
      }
      this.engine = nextEngine;
      this.state.gameId = nextEngine.gameId;
      this.state.maxPlayers = nextEngine.maxPlayers;
      if (nextGameId !== 'mafia') this.party.chaosMutator = 'NONE';
      this.chatAndPolls.pushSystemMessage('🎮 AfterHours', `Host switched the lobby game to ${GAME_LABELS[nextGameId] ?? nextGameId}.`);
      this.broadcastSync(false);
    });
  }

  async setPublic(requesterId: string, isPublic: boolean): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost)) return;
      this.state.isPublic = isPublic;
      this.chatAndPolls.pushSystemMessage(
        '🌐 Visibility',
        isPublic ? 'Room is now PUBLIC on the Live Hub!' : 'Room is now PRIVATE (invite code only).'
      );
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

      // If verified Admin ("mohh") joins and an imposter holds "mohh", hash-rename the imposter!
      const renamed = reclaimReservedAdminName(this.state.players, { ...player, name: cleanName });
      if (renamed) {
        if (this.gameState) {
          (this.engine as { syncPlayerNames?: (s: unknown, names: Record<string, string>) => void })
            .syncPlayerNames?.(this.gameState, { [renamed.imposterId]: renamed.renamedTo });
        }
        this.chatAndPolls.pushSystemMessage(
          '👑 Admin Arrived',
          `The real mohh joined! Imposter renamed to ${renamed.renamedTo} 😂`
        );
      }

      if (this.state.players.some((p) => p.id !== player.id && p.name.trim().toLowerCase() === normalized)) {
        throw new Error(`Nickname "${cleanName}" is already taken in this lobby!`);
      }
      if (this.state.players.some((p) => p.id !== player.id && p.name.trim().toLowerCase() === normalized)) {
        throw new Error(`Nickname "${cleanName}" is already taken in this lobby!`);
      }

      const existing = this.state.players.find((p) => p.id === player.id);
      if (existing) {
        this.clearDisconnectTimer(player.id);
        existing.isConnected = true;
        existing.name = cleanName;
        if (player.flexAura) existing.flexAura = player.flexAura;
        if (player.flexTitle) existing.flexTitle = player.flexTitle;
        if (this.state.status === 'IN_GAME' && this.gameState && this.engine.hasParticipantLeft?.(this.gameState, player.id)) {
          existing.inWaitingLounge = true;
        }
        syncHostShieldToEngine(this.state.players, this.engine, this.gameState);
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
      this.lounge.ensurePlayerInMain(player.id);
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
      this.lounge.removePlayer(playerId);
      this.duo.handlePlayerRemoved(playerId);

      if (this.state.players.length === 0) {
        if (this.phaseTimer) clearTimeout(this.phaseTimer);
        this.party.stopSpotlightCycle();
        return true;
      }
      if (removed.isHost) {
        this.state.players[0].isHost = true;
        syncHostShieldToEngine(this.state.players, this.engine, this.gameState);
      }
      if (this.state.status === 'IN_GAME' && this.gameState) {
        if (removed.isConductor) {
          this.state.conductorMode = 'SYSTEM';
          this.chatAndPolls.pushSystemMessage('⚡ AfterHours', 'Conductor disconnected — System Auto resumed phase timers.');
        }
        this.engine.onPlayerLeave?.(this.gameState, playerId);
        if (this.engine.getPhaseSnapshot(this.gameState).phaseName === 'GAME_OVER') {
          if (this.phaseTimer) clearTimeout(this.phaseTimer);
        } else {
          this.schedulePhaseTimer();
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
      syncHostShieldToEngine(this.state.players, this.engine, this.gameState);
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
    this.lounge.removePlayer(targetId);
    this.duo.handlePlayerRemoved(targetId);
    if (this.state.players.length > 0 && !this.state.players.some((p) => p.isHost)) {
      this.state.players[0].isHost = true;
      syncHostShieldToEngine(this.state.players, this.engine, this.gameState);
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

  // async pushAdminSummonToChat(
  //   adminPlayerId: string,
  //   text: string,
  //   actionUrl?: string,
  //   actionLabel?: string
  // ): Promise<void> {
  //   return this.queue.enqueue(async () => {
  //     if (!this.state.players.some((p) => p.id === adminPlayerId && p.isAdmin)) return;
  //     this.chatAndPolls.pushPrivateAdminMessage(
  //       adminPlayerId,
  //       '🚨 Summon Ping',
  //       text,
  //       actionUrl,
  //       actionLabel
  //     );
  //     this.broadcastSync(false);
  //   });
  // }
  async createBooth(playerId: string, name: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      const creator = this.state.players.find((p) => p.id === playerId);
      if (!creator) return;
      const res = this.lounge.createBooth(creator, name);
      if (!res.ok) return void this.io.to(playerId).emit('room:error', res.error ?? 'Could not create booth');
      this.broadcastSync(true);
    });
  }

  async closeBooth(playerId: string, boothId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const requester = this.state.players.find((p) => p.id === playerId);
      if (requester && this.lounge.closeBooth(requester, boothId)) this.broadcastSync(true);
    });
  }

  async joinLoungeSpace(playerId: string, spaceId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      if (this.lounge.joinSpace(playerId, spaceId)) {
      this.duo.handlePlayerSpaceChange(playerId, spaceId);
      this.broadcastSync(true);
    }
    });
  }

  async setJukeboxTrack(playerId: string, urlOrId: string, title?: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      const sender = this.state.players.find((p) => p.id === playerId);
      if (!sender) return;
      const res = this.lounge.setTrack(sender, urlOrId, title);
      if (!res.ok) return void this.io.to(playerId).emit('room:error', res.error ?? 'Invalid YouTube link');
      this.broadcastSync(false);
    });
  }

  async toggleJukeboxPlayback(play: boolean): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      if (this.lounge.togglePlayback(play)) this.broadcastSync(false);
    });
  }

  async clearJukeboxTrack(): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.lounge.clearTrack()) this.broadcastSync(false);
    });
  }

  async drawIcebreaker(playerId: string, mood: IcebreakerMood): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      const sender = this.state.players.find((p) => p.id === playerId);
      if (!sender) return;
      this.lounge.drawIcebreaker(sender, mood);
      this.broadcastSync(false);
    });
  }

  async challengeDuo(
    requesterId: string,
    targetId: string,
    gameId: DuoGameId,
    privateBooth = false
  ): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      const from = this.state.players.find((p) => p.id === requesterId);
      const to = this.state.players.find((p) => p.id === targetId && p.isConnected);
      if (!from || !to) return;
      const res = this.duo.createChallenge(from, to, gameId, privateBooth);
      if (!res.ok) return void this.io.to(requesterId).emit('room:error', res.error ?? 'Could not send challenge');
      this.broadcastSync(false);
    });
  }

  async respondDuoChallenge(responderId: string, challengeId: string, accept: boolean): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      const spaces = this.lounge.getPlayerSpacesMap();
      const res = this.duo.respondChallenge(
        responderId,
        challengeId,
        accept,
        this.state.players,
        (pid) => spaces[pid] ?? 'MAIN',
        (p1, p2, label) => {
          const b = this.lounge.createPrivateDuoBooth(p1, p2, label);
          return b.ok && b.booth ? { ok: true, spaceId: b.booth.id } : { ok: false, error: b.error };
        }
      );
      if (!res.ok && res.error) {
        this.io.to(responderId).emit('room:error', res.error);
      }
      this.broadcastSync(Boolean(res.voiceChanged));
    });
  }

  async cancelDuoChallenge(requesterId: string, challengeId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.duo.cancelChallenge(requesterId, challengeId)) this.broadcastSync(false);
    });
  }

  async handleDuoAction(playerId: string, action: unknown): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      if (this.duo.handleAction(playerId, action)) this.broadcastSync(false);
    });
  }

  async rematchDuo(playerId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.duo.rematch(playerId)) this.broadcastSync(false);
    });
  }

  async challengeDuoWinner(spectatorId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      const spectator = this.state.players.find((p) => p.id === spectatorId);
      if (!spectator) return;
      const mySpace = this.lounge.getPlayerSpacesMap()[spectatorId] ?? 'MAIN';
      const res = this.duo.challengeWinner(spectator, mySpace);
      if (!res.ok) return void this.io.to(spectatorId).emit('room:error', res.error ?? 'Could not challenge winner');
      this.broadcastSync(false);
    });
  }

  async leaveDuoMatch(playerId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.duo.leaveMatch(playerId)) this.broadcastSync(false);
    });
  }

  async claimAdminHost(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const admin = this.state.players.find((p) => p.id === requesterId && p.isAdmin);
      if (!admin || admin.isHost) return;
      this.state.players.forEach((p) => (p.isHost = p.id === admin.id));
      syncHostShieldToEngine(this.state.players, this.engine, this.gameState);
      this.chatAndPolls.pushSystemMessage('👑 Admin', `${admin.name} claimed the Host crown.`);
      this.broadcastSync(false);
    });
  }

  async pushDevReply(fromName: string, text: string): Promise<void> {
    return this.queue.enqueue(async () => {
      this.chatAndPolls.pushSystemMessage(`👑 ${fromName}`, text);
      for (const p of this.state.players) {
        this.io.to(p.id).emit('dev:adminReply', { fromName, text });
      }
      this.broadcastSync(false);
    });
  }

  async pushAdminSummonToChat(
    adminPlayerId: string,
    text: string,
    actionUrl?: string,
    actionLabel?: string,
    summonRoomCode?: string
  ): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.state.players.some((p) => p.id === adminPlayerId && p.isAdmin)) return;
      this.chatAndPolls.pushPrivateAdminMessage(
        adminPlayerId,
        '🚨 Summon Ping',
        text,
        actionUrl,
        actionLabel,
        summonRoomCode
      );
      this.broadcastSync(false);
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

  async updatePlayerFlex(playerId: string, flexAura: string, flexTitle: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player) return;
      player.flexAura = flexAura.trim().slice(0, 24) || 'emerald';
      player.flexTitle = flexTitle.trim().slice(0, 32) || 'night-owl';
      this.broadcastSync(false);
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
      this.lounge.resetForGameStart(this.state.players);
      this.duo.clearAll();
      this.gameState = await this.engine.initGame(activeIds, conductorId, this.state.mafiaSettings);
      (this.engine as { syncPlayerNames?: (s: unknown, names: Record<string, string>) => void }).syncPlayerNames?.(
        this.gameState,
        Object.fromEntries(this.state.players.map((p) => [p.id, p.name]))
      );
      syncHostShieldToEngine(this.state.players, this.engine, this.gameState);
      (this.engine as { applyChaosMutator?: (s: unknown, m: ChaosMutatorId) => void }).applyChaosMutator?.(
        this.gameState,
        this.party.chaosMutator
      );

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
      const isDialDrag =
        typeof action === 'object' && action !== null && (action as { type?: string }).type === 'MOVE_DIAL';
      this.broadcastSync(!isDialDrag);
    });
  }

  async advancePhase(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (!this.state.players.some((p) => p.id === requesterId && p.isConductor) || this.state.status !== 'IN_GAME') return;
      this.gameState = await this.engine.onTimerExpire(this.gameState);
      this.schedulePhaseTimer();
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
        const recap = this.party.emitRecapIfNeeded(
          this.io,
          this.state.gameId,
          this.state.players,
          this.engine,
          this.gameState
        );
        if (recap && this.onMatchCompleted) {
          this.onMatchCompleted(this.state.code, this.state.gameId, recap);
        }
      }
    }

    const effectiveMatrix = this.getVoiceMatrix();
    const phase = rawPhase ? { ...rawPhase, voiceMatrix: effectiveMatrix } : null;
    const shouldSyncVoice = notifyVoice || phaseChanged;
    if (shouldSyncVoice && this.onVoiceMatrixChanged) {
      this.onVoiceMatrixChanged(this.state.code, effectiveMatrix);
    }

    const aliveIds = getAlivePlayerIds(this.state.players, this.engine, this.gameState);
    const spotlightId = this.party.getSpotlightPlayerId(this.state.status === 'IN_GAME', currentPhaseName, aliveIds);

    emitPersonalizedRoomSync({
      io: this.io,
      state: this.state,
      engine: this.engine,
      gameState: this.gameState,
      phase,
      currentPhaseName,
      shouldSyncVoice,
      chatAndPolls: this.chatAndPolls,
      partySnapshot: this.party.buildPartySnapshot(),
      chaosSnapshot: this.party.buildChaosSnapshot(spotlightId),
      loungeSnapshot: this.lounge.buildSnapshot(this.state.players),
      getDuoSnapshotFor: (pid) => {
        const snap = this.lounge.buildSnapshot(this.state.players);
        return this.duo.buildSnapshotForPlayer(pid, snap.playerSpaces[pid] ?? 'MAIN', snap.booths);
      },
    });
  }
}