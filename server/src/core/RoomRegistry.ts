import { Server } from 'socket.io';
import {
  ClientToServerEvents,
  Player,
  ServerToClientEvents,
  VoicePermissions,
} from '@nightfall/shared';
import { GameRegistry } from '../games/GameRegistry.js';
import { RoomInstance } from './RoomInstance.js';

export class RoomRegistry {
  private rooms = new Map<string, RoomInstance>();

  constructor(
    private readonly games: GameRegistry,
    private readonly io: Server<ClientToServerEvents, ServerToClientEvents>,
    private readonly onVoiceMatrixChanged?: (
      roomCode: string,
      matrix: Record<string, VoicePermissions>
    ) => void
  ) {}

  createRoom(host: Player, gameId: string): RoomInstance {
    const engine = this.games.get(gameId);
    const code = this.generateCode();
    const room = new RoomInstance(code, host, engine, this.io, this.onVoiceMatrixChanged);
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code: string): RoomInstance | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  deleteRoom(code: string): void {
    this.rooms.delete(code.toUpperCase());
  }

  private generateCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    do {
      code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }
}