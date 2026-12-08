import Fastify from 'fastify';
import { Server } from 'socket.io';
import { ClientToServerEvents, Player, ServerToClientEvents } from '@nightfall/shared';
import { GameRegistry } from './games/GameRegistry.js';
import { RoomRegistry } from './core/RoomRegistry.js';

const fastify = Fastify({ logger: true });
const io = new Server<ClientToServerEvents, ServerToClientEvents>(fastify.server, {
  cors: { origin: '*' },
});

const gameRegistry = new GameRegistry();
const roomRegistry = new RoomRegistry(gameRegistry, io);
const socketToRoom = new Map<string, string>();

const makePlayer = (id: string, name: string, isHost: boolean): Player => ({
  id,
  name: name.trim() || 'Guest',
  avatarSeed: `${name}-${id.slice(0, 4)}`,
  isHost,
  isConductor: false,
  isConnected: true,
  isMuted: false,
});

io.on('connection', (socket) => {
  socket.on('room:create', ({ playerName, gameId }, ack) => {
    try {
      const room = roomRegistry.createRoom(makePlayer(socket.id, playerName, true), gameId);
      socketToRoom.set(socket.id, room.state.code);
      room.broadcastSync();
      ack({ ok: true, code: room.state.code });
    } catch (err) {
      ack({ ok: false, error: (err as Error).message });
    }
  });

  socket.on('room:join', async ({ code, playerName }, ack) => {
    try {
      const room = roomRegistry.getRoom(code);
      if (!room) return ack({ ok: false, error: 'Room not found' });
      await room.addPlayer(makePlayer(socket.id, playerName, false));
      socketToRoom.set(socket.id, room.state.code);
      ack({ ok: true });
    } catch (err) {
      ack({ ok: false, error: (err as Error).message });
    }
  });

  socket.on('game:start', async () => {
    const code = socketToRoom.get(socket.id);
    const room = code ? roomRegistry.getRoom(code) : undefined;
    if (room) await room.startGame(socket.id).catch((e) => socket.emit('room:error', e.message));
  });

  socket.on('game:action', async (action) => {
    const code = socketToRoom.get(socket.id);
    const room = code ? roomRegistry.getRoom(code) : undefined;
    if (room) await room.handleGameAction(socket.id, action);
  });
});

await fastify.listen({ port: 4000, host: '0.0.0.0' });