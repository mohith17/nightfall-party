import { Server } from 'socket.io';
import {
  ClientToServerEvents,
  Player,
  ServerStatsPayload,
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
    const room = new RoomInstance(
      code,
      host,
      engine,
      (nextGameId) => this.games.get(nextGameId),
      this.io,
      this.onVoiceMatrixChanged
    );
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code: string): RoomInstance | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  deleteRoom(code: string): void {
    this.rooms.delete(code.toUpperCase());
  }

  getStats(connectedDevices: number, livekitEnabled: boolean): ServerStatsPayload {
    let totalPlayers = 0;
    const byGame: Record<string, { rooms: number; players: number }> = {
      mafia: { rooms: 0, players: 0 },
      undercover: { rooms: 0, players: 0 },
      avalon: { rooms: 0, players: 0 },
      wavelength: { rooms: 0, players: 0 },
    };

    for (const room of this.rooms.values()) {
      const count = room.state.players.length;
      totalPlayers += count;
      const gid = room.state.gameId;
      if (!byGame[gid]) byGame[gid] = { rooms: 0, players: 0 };
      byGame[gid].rooms += 1;
      byGame[gid].players += count;
    }

    return {
      activeRooms: this.rooms.size,
      totalPlayers,
      connectedDevices,
      livekitEnabled,
      byGame,
    };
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