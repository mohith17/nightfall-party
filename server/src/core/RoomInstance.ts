import { Server } from 'socket.io';
import {
  ClientToServerEvents,
  IGameEngine,
  Player,
  RoomState,
  ServerToClientEvents,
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

  async addPlayer(player: Player): Promise<void> {
    return this.queue.enqueue(async () => {
      if (this.state.status !== 'LOBBY') throw new Error('Game already started');
      if (this.state.players.length >= this.state.maxPlayers) throw new Error('Room is full');
      this.state.players.push(player);
      this.broadcastSync();
    });
  }

  async startGame(requesterId: string): Promise<void> {
    return this.queue.enqueue(async () => {
      const host = this.state.players.find((p) => p.id === requesterId && p.isHost);
      if (!host) throw new Error('Only the host can start the game');

      const conductor = this.state.players.find((p) => p.isConductor);
      const conductorId = this.state.conductorMode === 'HUMAN' ? (conductor?.id ?? null) : null;
      const activeIds = this.state.players
        .filter((p) => p.id !== conductorId)
        .map((p) => p.id);

      if (activeIds.length < this.engine.minPlayers) {
        throw new Error(`Need at least ${this.engine.minPlayers} players`);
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
      this.schedulePhaseTimer();
      this.broadcastSync();
    });
  }

  private schedulePhaseTimer(): void {
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    const snapshot = this.engine.getPhaseSnapshot(this.gameState);
    if (!snapshot.endsAt) return; // Human Conductor controls pacing manually

    const delayMs = Math.max(0, snapshot.endsAt - Date.now());
    this.phaseTimer = setTimeout(() => {
      void this.queue.enqueue(async () => {
        this.gameState = await this.engine.onTimerExpire(this.gameState);
        this.schedulePhaseTimer();
        this.broadcastSync();
      });
    }, delayMs);
  }

  broadcastSync(): void {
    const phase = this.gameState ? this.engine.getPhaseSnapshot(this.gameState) : null;
    for (const player of this.state.players) {
      this.io.to(player.id).emit('room:sync', {
        room: this.state,
        phase,
        gameView: this.gameState ? this.engine.sanitizeForPlayer(this.gameState, player.id) : null,
      });
    }
  }
}