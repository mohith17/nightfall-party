import { Server } from 'socket.io';
import {
  ClientToServerEvents,
  ConductorMode,
  IGameEngine,
  Player,
  RoomState,
  ServerToClientEvents,
  ThemeId,
} from '@nightfall/shared';
import { AsyncRoomQueue } from './AsyncRoomQueue.js';

export class RoomInstance {
  public readonly queue = new AsyncRoomQueue();
  public state: RoomState;
  private gameState: unknown = null;
  private phaseTimer: NodeJS.Timeout | null = null;

  constructor(
    code: string,
    host: Player,
    private readonly engine: IGameEngine,
    private readonly io: Server<ClientToServerEvents, ServerToClientEvents>
  ) {
    this.state = {
      code,
      gameId: engine.gameId,
      theme: 'pastel-cream',
      conductorMode: 'SYSTEM',
      status: 'LOBBY',
      players: [host],
      maxPlayers: engine.maxPlayers,
    };
  }

  getAllowedSpeakersFor(playerId: string): string[] {
    if (this.state.status !== 'IN_GAME' || !this.gameState) {
      return this.state.players.map((p) => p.id);
    }
    const snapshot = this.engine.getPhaseSnapshot(this.gameState);
    return snapshot.voiceMatrix[playerId]?.canHearFrom ?? [];
  }

  async addPlayer(player: Player): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') throw new Error('Game already started');
      if (this.state.players.length >= this.state.maxPlayers) throw new Error('Room is full');
      this.state.players.push(player);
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
    settings: { conductorMode?: ConductorMode; theme?: ThemeId }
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
      this.gameState = await this.engine.initGame(activeIds, conductorId);
      this.state.status = 'IN_GAME';
      this.schedulePhaseTimer();
      this.broadcastSync();
    });
  }

  async handleGameAction(playerId: string, action: unknown): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'IN_GAME') return;
      this.gameState = await this.engine.handleAction(this.gameState, playerId, action);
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
    for (const player of this.state.players) {
      this.io.to(player.id).emit('room:sync', {
        room: this.state,
        phase,
        gameView: this.gameState ? this.engine.sanitizeForPlayer(this.gameState, player.id) : null,
      });
      if (notifyVoice) this.io.to(player.id).emit('voice:matrixUpdated');
    }
  }
}