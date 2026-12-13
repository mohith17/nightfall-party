import { Server } from 'socket.io';
import {
  ChaosMutatorId,
  ChaosStateSnapshot,
  ChatChannel,
  ChatMessage,
  ClientToServerEvents,
  ConductorMode,
  IGameEngine,
  MafiaSettings,
  PartyStateSnapshot,
  Player,
  RoomPoll,
  RoomState,
  ServerToClientEvents,
  SoundCueId,
  ThemeId,
  VoiceHealthStatus,
  VoicePermissions,
} from '@nightfall/shared';
import { AsyncRoomQueue } from './AsyncRoomQueue.js';
import { buildMatchRecapPayload } from './MatchRecapBuilder.js';

export class RoomInstance {
  public readonly queue = new AsyncRoomQueue();
  public state: RoomState;
  private engine: IGameEngine;
  private gameState: unknown = null;
  private phaseTimer: NodeJS.Timeout | null = null;
  private spotlightTimer: NodeJS.Timeout | null = null;
  private disconnectTimers = new Map<string, NodeJS.Timeout>();
  private chatLog: ChatMessage[] = [];
  private activePoll: RoomPoll | null = null;

  // Party & Chaos State
  private lastPhaseName = '';
  private recapSentForCurrentGame = false;
  private susVotes = new Map<string, Set<string>>();
  private totalSusReceived = new Map<string, number>();
  private speakingMs = new Map<string, number>();
  private ghostOmenVotes = new Map<string, string>();
  private ghostHauntUsedThisPhase = false;
  private soundCooldowns = new Map<string, number>();

  private chaosMutator: ChaosMutatorId = 'NONE';
  private spotlightIndex = 0;
  private spotlightEndsAt: number | null = null;
  private anonWhisperUsed = new Set<string>();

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
      players: [{ ...host, inWaitingLounge: false, voiceHealth: 'CONNECTING' }],
      maxPlayers: initialEngine.maxPlayers,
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

  private getCurrentSpotlightPlayerId(): string | null {
    if (this.chaosMutator !== 'PASS_THE_MIC' || this.state.status !== 'IN_GAME' || !this.gameState) {
      return null;
    }
    const snap = this.engine.getPhaseSnapshot(this.gameState);
    if (snap.phaseName !== 'DAY_DEBATE') return null;
    const aliveIds = this.getAlivePlayerIds();
    if (aliveIds.length === 0) return null;
    return aliveIds[this.spotlightIndex % aliveIds.length];
  }

  private startSpotlightCycle(): void {
    this.stopSpotlightCycle();
    if (this.chaosMutator !== 'PASS_THE_MIC') return;
    this.spotlightIndex = 0;
    this.spotlightEndsAt = Date.now() + 15_000;

    this.spotlightTimer = setInterval(() => {
      void this.queue.enqueue(async () => {
        if (this.state.status !== 'IN_GAME' || !this.gameState) {
          this.stopSpotlightCycle();
          return;
        }
        const snap = this.engine.getPhaseSnapshot(this.gameState);
        if (snap.phaseName !== 'DAY_DEBATE') {
          this.stopSpotlightCycle();
          return;
        }
        this.spotlightIndex += 1;
        this.spotlightEndsAt = Date.now() + 15_000;
        this.broadcastSync(true);
      });
    }, 15_000);
  }

  private stopSpotlightCycle(): void {
    if (this.spotlightTimer) {
      clearInterval(this.spotlightTimer);
      this.spotlightTimer = null;
    }
    this.spotlightEndsAt = null;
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

      // Waiting Lounge late-joiners are listen-only until the round ends
      const activeIds = this.state.players
        .filter((p) => !p.inWaitingLounge)
        .map((p) => p.id);

      for (const p of this.state.players) {
        if (p.inWaitingLounge) {
          matrix[p.id] = {
            canSpeakTo: [],
            canHearFrom: activeIds.filter((id) => id !== p.id),
            isGhostChannel: false,
          };
        }
      }

      // Pass the Mic Spotlight restriction during Day Debate
      const spotlightId = this.getCurrentSpotlightPlayerId();
      if (spotlightId) {
        for (const [id, perms] of Object.entries(matrix)) {
          if (!perms.isGhostChannel) {
            matrix[id] = {
              ...perms,
              canSpeakTo: id === spotlightId ? perms.canSpeakTo : [],
            };
          }
        }
      }

      // Link 2+ Mafia or 2+ Detectives on their active night turn
      const roleByPhase: Record<string, string> = {
        NIGHT_MAFIA: 'MAFIA',
        NIGHT_DETECTIVE: 'DETECTIVE',
      };
      const activeRole = roleByPhase[snap.phaseName];
      if (activeRole) {
        const activeGroupIds: string[] = [];
        for (const p of this.state.players) {
          if (p.inWaitingLounge) continue;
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
        canSpeakTo: allIds,
        canHearFrom: others,
        isGhostChannel: false,
      };
    }
    return matrix;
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

  private buildChaosSnapshot(): ChaosStateSnapshot {
    return {
      activeMutator: this.chaosMutator,
      spotlightPlayerId: this.getCurrentSpotlightPlayerId(),
      spotlightEndsAt: this.spotlightEndsAt,
      anonWhisperUsedBy: Array.from(this.anonWhisperUsed),
    };
  }

  async switchGame(requesterId: string, nextGameId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost)) return;
      if (this.state.gameId === nextGameId) return;

      const nextEngine = this.resolveEngine(nextGameId);
      this.engine = nextEngine;
      this.state.gameId = nextEngine.gameId;
      this.state.maxPlayers = nextEngine.maxPlayers;
      if (nextGameId !== 'mafia') {
        this.chaosMutator = 'NONE';
      }

      const labels: Record<string, string> = {
        mafia: 'Nightfall: Mafia',
        undercover: 'Undercover: Word Bluff',
        avalon: 'Secret Council',
        wavelength: 'Vibe Dial',
      };
      this.chatLog.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: 'SYSTEM',
        senderName: '🎮 Arena',
        text: `Host switched the lobby game to ${labels[nextGameId] ?? nextGameId}.`,
        channel: 'PUBLIC',
        timestamp: Date.now(),
      });
      if (this.chatLog.length > 80) this.chatLog.shift();

      this.broadcastSync(false);
    });
  }

  async setChaosMutator(requesterId: string, mutator: ChaosMutatorId): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') return;
      if (!this.state.players.some((p) => p.id === requesterId && p.isHost)) return;
      const valid: ChaosMutatorId[] = [
        'NONE',
        'JESTER',
        'PASS_THE_MIC',
        'ANONYMOUS_WHISPER',
        'KARMA_TRAP',
      ];
      if (!valid.includes(mutator)) return;
      this.chaosMutator = mutator;
      this.broadcastSync(false);
    });
  }

  async sendAnonymousWhisper(playerId: string, rawText: string): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.chaosMutator !== 'ANONYMOUS_WHISPER' || this.state.status !== 'IN_GAME') return;
      if (this.anonWhisperUsed.has(playerId)) return;
      const player = this.state.players.find((p) => p.id === playerId);
      if (!player || player.inWaitingLounge) return;

      const view = this.gameState
        ? (this.engine.sanitizeForPlayer(this.gameState, playerId) as { isAlive?: boolean } | null)
        : null;
      if (!view?.isAlive) return;

      const text = rawText.trim().slice(0, 160);
      if (!text) return;

      this.anonWhisperUsed.add(playerId);
      this.chatLog.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: 'ANON',
        senderName: '🕵️ Anonymous Whisper',
        text,
        channel: 'PUBLIC',
        timestamp: Date.now(),
      });
      if (this.chatLog.length > 80) this.chatLog.shift();
      this.broadcastSync(false);
    });
  }

  async addPlayer(player: Player): Promise<void> {
    return this.queue.enqueue(async () => {
      const cleanName = player.name.trim() || 'Guest';
      const normalized = cleanName.toLowerCase();

      const nameTaken = this.state.players.some(
        (p) => p.id !== player.id && p.name.trim().toLowerCase() === normalized
      );
      if (nameTaken) {
        throw new Error(`Nickname "${cleanName}" is already taken in this lobby!`);
      }

      const existing = this.state.players.find((p) => p.id === player.id);
      if (existing) {
        this.clearDisconnectTimer(player.id);
        existing.isConnected = true;
        existing.name = cleanName;
        this.syncEngineHostShield();
        this.broadcastSync(true);
        return;
      }

      if (this.state.players.length >= 15) {
        throw new Error('Room is full (15/15)');
      }

      // If a game is already in progress, admit them into the listen-only Waiting Lounge
      const joinIntoWaitingLounge = this.state.status === 'IN_GAME';
      this.state.players.push({
        ...player,
        name: cleanName,
        inWaitingLounge: joinIntoWaitingLounge,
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
      this.susVotes.delete(playerId);
      this.ghostOmenVotes.delete(playerId);

      if (this.state.players.length === 0) {
        if (this.phaseTimer) clearTimeout(this.phaseTimer);
        this.stopSpotlightCycle();
        return true;
      }

      if (removed.isHost) {
        this.state.players[0].isHost = true;
        this.syncEngineHostShield();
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
      const isHost = this.state.players.some((p) => p.id === requesterId && p.isHost);
      if (!isHost || requesterId === targetId) return;
      this.performKick(targetId, 'You were removed by the host.');
      this.broadcastSync(true);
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

  // --- Voice Health & Interactive Party Handlers ---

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
    if (!sender || !target || requesterId === targetId) return;
    this.io.to(target.id).emit('voice:nudged', { fromName: sender.name });
  }

  recordSpeaking(playerId: string, deltaMs: number): void {
    if (this.state.status !== 'IN_GAME') return;
    const safeDelta = Math.min(Math.max(0, deltaMs), 10_000);
    this.speakingMs.set(playerId, (this.speakingMs.get(playerId) ?? 0) + safeDelta);
  }

  sendReaction(playerId: string, rawEmoji: string): void {
    const sender = this.state.players.find((p) => p.id === playerId);
    const allowed = new Set(['🧢', '👀', '💀', '🚨', '👏', '🔥', '😂', '🤡']);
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
    if (!sender || sender.inWaitingLounge) return;
    const now = Date.now();
    const lastUsed = this.soundCooldowns.get(playerId) ?? 0;
    if (now - lastUsed < 2500) return;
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
      const sender = this.state.players.find((p) => p.id === requesterId);
      if (!sender || sender.inWaitingLounge) return;
      if (!this.state.players.some((p) => p.id === targetId && !p.inWaitingLounge)) return;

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
      const player = this.state.players.find((p) => p.id === ghostId);
      if (!player || player.inWaitingLounge) return;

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

    const activePlayers = this.state.players.filter((p) => !p.inWaitingLounge);
    const payload = buildMatchRecapPayload(
      this.state.gameId,
      activePlayers,
      this.engine,
      this.gameState,
      this.totalSusReceived,
      this.speakingMs
    );

    for (const p of this.state.players) {
      this.io.to(p.id).emit('party:recap', payload);
    }
  }

  async sendChat(playerId: string, rawText: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const text = rawText.trim().slice(0, 280);
      const sender = this.state.players.find((p) => p.id === playerId);
      if (!text || !sender) return;

      // Prevent Waiting Lounge late-joiners from posting into active match chat
      if (this.state.status === 'IN_GAME' && sender.inWaitingLounge) {
        return;
      }

      let channel: ChatChannel = 'PUBLIC';
      if (this.state.status === 'IN_GAME' && this.gameState) {
        const snap = this.engine.getPhaseSnapshot(this.gameState);
        const perms = this.getVoiceMatrix()[playerId];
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
      this.stopSpotlightCycle();
      this.emitMatchRecap();
      this.gameState = null;
      this.state.status = 'LOBBY';
      this.state.players.forEach((p) => {
        p.inWaitingLounge = false;
      });
      this.susVotes.clear();
      this.ghostOmenVotes.clear();
      this.ghostHauntUsedThisPhase = false;
      this.anonWhisperUsed.clear();
      this.broadcastSync(true);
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

      // Admit everyone into the new match and clear any Waiting Lounge flags
      this.state.players.forEach((p) => {
        p.inWaitingLounge = false;
      });

      const conductorId = this.state.conductorMode === 'HUMAN' ? (conductor?.id ?? null) : null;
      const activeIds = this.state.players.filter((p) => p.id !== conductorId).map((p) => p.id);
      if (activeIds.length < this.engine.minPlayers) {
        throw new Error(`Need at least ${this.engine.minPlayers} active players`);
      }
      if (activeIds.length > this.engine.maxPlayers) {
        throw new Error(`${this.engine.gameId.toUpperCase()} supports up to ${this.engine.maxPlayers} players`);
      }

      this.recapSentForCurrentGame = false;
      this.lastPhaseName = '';
      this.susVotes.clear();
      this.totalSusReceived.clear();
      this.speakingMs.clear();
      this.ghostOmenVotes.clear();
      this.ghostHauntUsedThisPhase = false;
      this.anonWhisperUsed.clear();
      this.stopSpotlightCycle();

      this.gameState = await this.engine.initGame(activeIds, conductorId, this.state.mafiaSettings);
      this.syncEngineHostShield();

      const engineWithChaos = this.engine as IGameEngine & {
        applyChaosMutator?: (state: unknown, mutator: ChaosMutatorId) => void;
      };
      engineWithChaos.applyChaosMutator?.(this.gameState, this.chaosMutator);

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
      const isConductor = this.state.players.some((p) => p.id === requesterId && p.isConductor);
      if (!isConductor || this.state.status !== 'IN_GAME') return;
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
      this.susVotes.clear();
      this.ghostOmenVotes.clear();
      this.ghostHauntUsedThisPhase = false;

      if (currentPhaseName === 'DAY_DEBATE') {
        this.startSpotlightCycle();
      } else {
        this.stopSpotlightCycle();
      }

      if (/OVER|WIN|END/i.test(currentPhaseName)) {
        this.emitMatchRecap();
      }
    }

    const effectiveMatrix = this.getVoiceMatrix();
    const phase = rawPhase ? { ...rawPhase, voiceMatrix: effectiveMatrix } : null;

    const shouldSyncVoice = notifyVoice || phaseChanged;
    if (shouldSyncVoice && this.onVoiceMatrixChanged) {
      this.onVoiceMatrixChanged(this.state.code, effectiveMatrix);
    }

    const partySnapshot = this.buildPartySnapshot();
    const chaosSnapshot = this.buildChaosSnapshot();

    for (const player of this.state.players) {
      const view =
        this.gameState && !player.inWaitingLounge
          ? (this.engine.sanitizeForPlayer(this.gameState, player.id) as {
              myRole?: string;
              isAlive?: boolean;
            })
          : null;

      const visibleChat = this.chatLog.filter((m) => {
        if (m.channel === 'PUBLIC') return true;
        if (this.state.status !== 'IN_GAME' || !view || player.inWaitingLounge) return false;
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
        chaos: chaosSnapshot,
      });
      if (shouldSyncVoice) this.io.to(player.id).emit('voice:matrixUpdated');
    }
  }
}