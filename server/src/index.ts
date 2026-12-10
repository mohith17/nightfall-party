import Fastify from 'fastify';
import { Server } from 'socket.io';
import { ClientToServerEvents, Player, ServerToClientEvents } from '@nightfall/shared';
import { env } from './config/env.js';
import { GameRegistry } from './games/GameRegistry.js';
import { MafiaEngine } from './games/mafia/MafiaEngine.js';
import { RoomRegistry } from './core/RoomRegistry.js';
import { VoiceSessionManager } from './voice/VoiceSessionManager.js';

const fastify = Fastify({ logger: true });
const io = new Server<ClientToServerEvents, ServerToClientEvents>(fastify.server, {
  cors: { origin: '*' },
});

const gameRegistry = new GameRegistry();
gameRegistry.register(new MafiaEngine());

const roomRegistry = new RoomRegistry(gameRegistry, io);
const voiceManager = new VoiceSessionManager();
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
  const getRoom = () => {
    const code = socketToRoom.get(socket.id);
    return code ? roomRegistry.getRoom(code) : undefined;
  };

  const leaveCurrentRoom = async () => {
    const code = socketToRoom.get(socket.id);
    if (!code) return;
    socketToRoom.delete(socket.id);
    const room = roomRegistry.getRoom(code);
    if (room && (await room.removePlayer(socket.id))) {
      roomRegistry.deleteRoom(code);
    }
  };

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

  socket.on('room:leave', () => void leaveCurrentRoom());
  socket.on('room:kick', (targetId) => void getRoom()?.kickPlayer(socket.id, targetId));
  socket.on('room:updateSettings', (s) => void getRoom()?.updateSettings(socket.id, s));
  socket.on('room:claimConductor', () => void getRoom()?.claimConductor(socket.id));
  socket.on('game:start', () => void getRoom()?.startGame(socket.id).catch((e: Error) => socket.emit('room:error', e.message)));
  socket.on('game:stop', () => void getRoom()?.stopToLobby(socket.id));
  socket.on('game:resetToLobby', () => void getRoom()?.stopToLobby(socket.id));
  socket.on('game:action', (a) => void getRoom()?.handleGameAction(socket.id, a));
  socket.on('conductor:advancePhase', () => void getRoom()?.advancePhase(socket.id));

  socket.on('chat:send', (text) => void getRoom()?.sendChat(socket.id, text));
  socket.on('poll:createKick', (targetId) => void getRoom()?.createKickPoll(socket.id, targetId));
  socket.on('poll:createCustom', ({ question, options }) => void getRoom()?.createCustomPoll(socket.id, question, options));
  socket.on('poll:vote', (optionIndex) => void getRoom()?.votePoll(socket.id, optionIndex));

  socket.on('voice:init', async (ack) => {
    ack(await voiceManager.initPlayerSession(socket.id).catch((e: Error) => ({ ok: false, error: e.message })));
  });

  socket.on('voice:publishTrack', async ({ sessionDescription, mid }, ack) => {
    ack(await voiceManager.publishMicTrack(socket.id, sessionDescription, mid).catch((e: Error) => ({ ok: false, error: e.message })));
  });

  socket.on('voice:syncSubscriptions', async (ack) => {
    const allowed = getRoom()?.getAllowedSpeakersFor(socket.id) ?? [];
    ack(await voiceManager.syncAllowedTracks(socket.id, allowed).catch((e: Error) => ({ ok: false, error: e.message })));
  });

  socket.on('voice:renegotiate', async ({ sessionDescription }, ack) => {
    await voiceManager.completeRenegotiation(socket.id, sessionDescription);
    ack({ ok: true });
  });

  socket.on('voice:toggleMute', (isMuted) => void getRoom()?.toggleMute(socket.id, isMuted));

  socket.on('disconnect', () => {
    void leaveCurrentRoom();
    voiceManager.removePlayer(socket.id);
  });
});

await fastify.listen({ port: env.port, host: '0.0.0.0' });