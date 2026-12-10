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
  cors: { origin: env.clientOrigin },
});

const gameRegistry = new GameRegistry();
gameRegistry.register(new MafiaEngine());

const roomRegistry = new RoomRegistry(gameRegistry, io);
const voiceManager = new VoiceSessionManager();
const socketToIdentity = new Map<string, { code: string; playerId: string }>();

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
  const getIdentity = () => socketToIdentity.get(socket.id);
  const getRoom = () => {
    const ident = getIdentity();
    return ident ? roomRegistry.getRoom(ident.code) : undefined;
  };
  const myPlayerId = () => getIdentity()?.playerId ?? socket.id;

  const bindIdentity = (code: string, playerId: string) => {
    socketToIdentity.set(socket.id, { code, playerId });
    void socket.join(playerId);
  };

  const leaveExplicitly = async () => {
    const ident = getIdentity();
    if (!ident) return;
    socketToIdentity.delete(socket.id);
    const room = roomRegistry.getRoom(ident.code);
    if (room && (await room.removePlayer(ident.playerId))) {
      roomRegistry.deleteRoom(ident.code);
    }
  };

  socket.on('room:create', ({ playerName, gameId, playerToken }, ack) => {
    try {
      const id = playerToken || socket.id;
      const room = roomRegistry.createRoom(makePlayer(id, playerName, true), gameId);
      bindIdentity(room.state.code, id);
      room.broadcastSync();
      ack({ ok: true, code: room.state.code });
    } catch (err) {
      ack({ ok: false, error: (err as Error).message });
    }
  });

  socket.on('room:join', async ({ code, playerName, playerToken }, ack) => {
    try {
      const id = playerToken || socket.id;
      const room = roomRegistry.getRoom(code);
      if (!room) return ack({ ok: false, error: 'Room not found' });
      await room.addPlayer(makePlayer(id, playerName, false));
      bindIdentity(room.state.code, id);
      ack({ ok: true });
    } catch (err) {
      ack({ ok: false, error: (err as Error).message });
    }
  });

  socket.on('room:reconnect', async ({ code, playerToken }, ack) => {
    const room = roomRegistry.getRoom(code);
    if (!room) return ack({ ok: false });
    bindIdentity(room.state.code, playerToken);
    const ok = await room.reconnectPlayer(playerToken);
    if (!ok) socketToIdentity.delete(socket.id);
    ack({ ok });
  });

  socket.on('room:leave', () => void leaveExplicitly());
  socket.on('room:kick', (targetId) => void getRoom()?.kickPlayer(myPlayerId(), targetId));
  socket.on('room:updateSettings', (s) => void getRoom()?.updateSettings(myPlayerId(), s));
  socket.on('room:claimConductor', () => void getRoom()?.claimConductor(myPlayerId()));
  socket.on('game:start', () => void getRoom()?.startGame(myPlayerId()).catch((e: Error) => socket.emit('room:error', e.message)));
  socket.on('game:stop', () => void getRoom()?.stopToLobby(myPlayerId()));
  socket.on('game:resetToLobby', () => void getRoom()?.stopToLobby(myPlayerId()));
  socket.on('game:action', (a) => void getRoom()?.handleGameAction(myPlayerId(), a));
  socket.on('conductor:advancePhase', () => void getRoom()?.advancePhase(myPlayerId()));

  socket.on('chat:send', (text) => void getRoom()?.sendChat(myPlayerId(), text));
  socket.on('poll:createKick', (targetId) => void getRoom()?.createKickPoll(myPlayerId(), targetId));
  socket.on('poll:createCustom', ({ question, options }) => void getRoom()?.createCustomPoll(myPlayerId(), question, options));
  socket.on('poll:vote', (optionIndex) => void getRoom()?.votePoll(myPlayerId(), optionIndex));

  socket.on('voice:init', async (ack) => {
    ack(await voiceManager.initPlayerSession(myPlayerId()).catch((e: Error) => ({ ok: false, error: e.message })));
  });

  socket.on('voice:publishTrack', async ({ sessionDescription, mid }, ack) => {
    ack(await voiceManager.publishMicTrack(myPlayerId(), sessionDescription, mid).catch((e: Error) => ({ ok: false, error: e.message })));
  });

  socket.on('voice:syncSubscriptions', async (ack) => {
    const allowed = getRoom()?.getAllowedSpeakersFor(myPlayerId()) ?? [];
    ack(await voiceManager.syncAllowedTracks(myPlayerId(), allowed).catch((e: Error) => ({ ok: false, error: e.message })));
  });

  socket.on('voice:renegotiate', async ({ sessionDescription }, ack) => {
    await voiceManager.completeRenegotiation(myPlayerId(), sessionDescription);
    ack({ ok: true });
  });

  socket.on('voice:toggleMute', (isMuted) => void getRoom()?.toggleMute(myPlayerId(), isMuted));

  socket.on('disconnect', () => {
    const ident = getIdentity();
    socketToIdentity.delete(socket.id);
    if (!ident) return;
    const room = roomRegistry.getRoom(ident.code);
    if (room) {
      room.markDisconnected(ident.playerId, () => roomRegistry.deleteRoom(ident.code));
    }
    voiceManager.removePlayer(ident.playerId);
  });
});

await fastify.listen({ port: env.port, host: '0.0.0.0' });