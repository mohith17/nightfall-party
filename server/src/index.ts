import Fastify from 'fastify';
import { Server } from 'socket.io';
import { ClientToServerEvents, Player, ServerToClientEvents } from '@nightfall/shared';
import { env } from './config/env.js';
import { GameRegistry } from './games/GameRegistry.js';
import { MafiaEngine } from './games/mafia/MafiaEngine.js';
import { UndercoverEngine } from './games/undercover/UndercoverEngine.js';
import { AvalonEngine } from './games/avalon/AvalonEngine.js';
import { WavelengthEngine } from './games/wavelength/WavelengthEngine.js';
import { RoomRegistry } from './core/RoomRegistry.js';
import { LiveKitVoiceManager } from './voice/LiveKitVoiceManager.js';
import { DevContactService } from './services/DevContactService.js';

const fastify = Fastify({ logger: true });

const io = new Server<ClientToServerEvents, ServerToClientEvents>(fastify.server, {
  cors: {
    origin: env.clientOrigin,
    methods: ['GET', 'POST'],
  },
});

const gameRegistry = new GameRegistry();
gameRegistry.register(new MafiaEngine());
gameRegistry.register(new UndercoverEngine());
gameRegistry.register(new AvalonEngine());
gameRegistry.register(new WavelengthEngine());

const livekit = new LiveKitVoiceManager();
const devContact = new DevContactService();
const roomRegistry = new RoomRegistry(gameRegistry, io, (roomCode, matrix) => {
  void livekit.syncRoomPermissions(roomCode, matrix);
});
const socketToIdentity = new Map<string, { code: string; playerId: string }>();

fastify.get('/', async () => ({
  ok: true,
  service: 'afterhours-server',
  corsOrigin: env.clientOrigin,
  ...roomRegistry.getStats(io.engine.clientsCount, env.hasLiveKit),
}));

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
      void livekit.deleteRoom(ident.code);
    }
  };

  socket.on('server:getStats', (ack) => {
    ack(roomRegistry.getStats(io.engine.clientsCount, env.hasLiveKit));
  });

  socket.on('server:listPublicRooms', (ack) => {
    ack(roomRegistry.listPublicRooms());
  });

  // Talk-to-Dev endpoints: WhatsApp summon & Gmail feedback (rate-limited server-side)
  socket.on('dev:summon', async (payload, ack) => {
    ack(await devContact.handleSummon(myPlayerId(), payload));
  });
  socket.on('dev:feedback', async (payload, ack) => {
    ack(await devContact.handleFeedback(myPlayerId(), payload));
  });

  socket.on('room:create', ({ playerName, gameId, playerToken, isPublic, startInLounge }, ack) => {
    try {
      const id = playerToken || socket.id;
      const room = roomRegistry.createRoom(makePlayer(id, playerName, true), gameId, {
        isPublic,
        startInLounge,
      });
      bindIdentity(room.state.code, id);
      room.broadcastSync();
      ack({ ok: true, code: room.state.code });
    } catch (err) {
      ack({ ok: false, error: (err as Error).message });
    }
  });

  socket.on('room:join', async ({ code, playerName, playerToken }, ack) => {
    const id = playerToken || socket.id;
    const room = roomRegistry.getRoom(code);
    if (!room) return ack({ ok: false, error: 'Room not found' });
    try {
      bindIdentity(room.state.code, id);
      await room.addPlayer(makePlayer(id, playerName, false));
      ack({ ok: true });
    } catch (err) {
      socketToIdentity.delete(socket.id);
      void socket.leave(id);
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
  socket.on('room:transferHost', (targetId) => void getRoom()?.transferHost(myPlayerId(), targetId));
  socket.on('room:switchGame', (nextGameId) => void getRoom()?.switchGame(myPlayerId(), nextGameId));
  socket.on('room:setPublic', (isPublic) => void getRoom()?.setPublic(myPlayerId(), isPublic));
  socket.on('room:returnToLobby', () => void getRoom()?.returnToLobby(myPlayerId()));
  socket.on('room:bringAllToLobby', () => void getRoom()?.bringAllToLobby(myPlayerId()));
  socket.on('room:setChaosMutator', (mutator) => void getRoom()?.setChaosMutator(myPlayerId(), mutator));
  socket.on('room:updateSettings', (s) => void getRoom()?.updateSettings(myPlayerId(), s));
  socket.on('room:claimConductor', () => void getRoom()?.claimConductor(myPlayerId()));
  socket.on('game:start', () => void getRoom()?.startGame(myPlayerId()).catch((e: Error) => socket.emit('room:error', e.message)));
  socket.on('game:stop', () => void getRoom()?.stopToLobby(myPlayerId()));
  socket.on('game:resetToLobby', () => void getRoom()?.stopToLobby(myPlayerId()));
  socket.on('game:action', (a) => void getRoom()?.handleGameAction(myPlayerId(), a));
  socket.on('conductor:advancePhase', () => void getRoom()?.advancePhase(myPlayerId()));

  socket.on('chat:send', (payload) => {
    const text = typeof payload === 'string' ? payload : payload.text;
    const channel = typeof payload === 'string' ? undefined : payload.channel;
    void getRoom()?.sendChat(myPlayerId(), text, channel);
  });
  socket.on('chat:edit', ({ messageId, text }) => void getRoom()?.editChat(myPlayerId(), messageId, text));
  socket.on('chat:delete', (messageId) => void getRoom()?.deleteChat(myPlayerId(), messageId));
  socket.on('poll:createKick', (targetId) => void getRoom()?.createKickPoll(myPlayerId(), targetId));
  socket.on('poll:createCustom', ({ question, options }) => void getRoom()?.createCustomPoll(myPlayerId(), question, options));
  socket.on('poll:vote', (optionIndex) => void getRoom()?.votePoll(myPlayerId(), optionIndex));

  socket.on('voice:getToken', async (ack) => {
    const room = getRoom();
    if (!room) return ack({ ok: false, error: 'Not in a room' });
    const player = room.state.players.find((p) => p.id === myPlayerId());
    ack(await livekit.createToken(room.state.code, myPlayerId(), player?.name ?? 'Player'));
  });

  const triggerVoiceSync = () => {
    const room = getRoom();
    if (!room) return;
    void livekit.syncRoomPermissions(room.state.code, room.getVoiceMatrix());
  };

  socket.on('voice:trackPublished', triggerVoiceSync);
  socket.on('voice:resync', triggerVoiceSync);
  socket.on('voice:reportSpeaking', (deltaMs) => getRoom()?.recordSpeaking(myPlayerId(), deltaMs));
  socket.on('voice:toggleMute', (isMuted) => void getRoom()?.toggleMute(myPlayerId(), isMuted));
  socket.on('voice:reportHealth', (status) => void getRoom()?.reportVoiceHealth(myPlayerId(), status));
  socket.on('voice:nudgePlayer', (targetId) => getRoom()?.nudgePlayerVoice(myPlayerId(), targetId));

  socket.on('party:react', (emoji) => getRoom()?.sendReaction(myPlayerId(), emoji));
  socket.on('party:sound', (cue) => getRoom()?.triggerSoundCue(myPlayerId(), cue));
  socket.on('party:toggleSus', (targetId) => void getRoom()?.toggleSus(myPlayerId(), targetId));
  socket.on('party:ghostVote', (omen) => void getRoom()?.voteGhostOmen(myPlayerId(), omen));
  socket.on('party:anonWhisper', (text) => void getRoom()?.sendAnonymousWhisper(myPlayerId(), text));

  socket.on('disconnect', () => {
    const ident = getIdentity();
    socketToIdentity.delete(socket.id);
    if (!ident) return;
    const room = roomRegistry.getRoom(ident.code);
    if (room) {
      room.markDisconnected(ident.playerId, () => {
        roomRegistry.deleteRoom(ident.code);
        void livekit.deleteRoom(ident.code);
      });
    }
  });
});

await fastify.listen({ port: env.port, host: '0.0.0.0' });