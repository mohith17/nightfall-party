import Fastify from 'fastify';
import { Server } from 'socket.io';
import {
  AdminSummonAlert,
  ClientToServerEvents,
  Player,
  ServerToClientEvents,
} from '@nightfall/shared';
import { env } from './config/env.js';
import { GameRegistry } from './games/GameRegistry.js';
import { MafiaEngine } from './games/mafia/MafiaEngine.js';
import { UndercoverEngine } from './games/undercover/UndercoverEngine.js';
import { AvalonEngine } from './games/avalon/AvalonEngine.js';
import { WavelengthEngine } from './games/wavelength/WavelengthEngine.js';
import { RoomRegistry } from './core/RoomRegistry.js';
import { LiveKitVoiceManager } from './voice/LiveKitVoiceManager.js';
import { DevContactService } from './services/DevContactService.js';
import { SupabaseStatsService } from './services/SupabaseStatsService.js';
import { PaymentService } from './services/PaymentService.js';

const fastify = Fastify({ logger: true });

const io = new Server<ClientToServerEvents, ServerToClientEvents>(fastify.server, {
  cors: {
    origin: env.clientOrigin,
    methods: ['GET', 'POST'],
  },
  pingInterval: 10_000,
  pingTimeout: 8_000,
});

const gameRegistry = new GameRegistry();
gameRegistry.register(new MafiaEngine());
gameRegistry.register(new UndercoverEngine());
gameRegistry.register(new AvalonEngine());
gameRegistry.register(new WavelengthEngine());

const livekit = new LiveKitVoiceManager();
const devContact = new DevContactService();
const supabaseStats = new SupabaseStatsService();
const paymentService = new PaymentService();
const roomRegistry = new RoomRegistry(
  gameRegistry,
  io,
  (roomCode, matrix) => {
    void livekit.syncRoomPermissions(roomCode, matrix);
  },
  (roomCode, gameId, recap) => {
    void supabaseStats.recordCompletedMatch(roomCode, gameId, recap, (playerToken) => {
      io.to(playerToken).emit('profile:statsUpdated');
    });
  }
);

const socketToIdentity = new Map<string, { code: string; playerId: string }>();
const socketToDevice = new Map<string, string>(); // socket.id -> unique browser deviceId
const verifiedAdminTokens = new Set<string>();
const onlineAdminSockets = new Map<string, string>();

const getUniqueOnlineCount = () => new Set(socketToDevice.values()).size;

fastify.get('/', async () => ({
  ok: true,
  service: 'afterhours-server',
  corsOrigin: env.clientOrigin,
  ...roomRegistry.getStats(getUniqueOnlineCount(), env.hasLiveKit),
}));

fastify.addHook('onRequest', async (request, reply) => {
  if (!request.url.startsWith('/api/')) return;
  const allowOrigin =
    env.clientOrigin === '*' ? (request.headers.origin ?? '*') : env.clientOrigin;
  reply.header('Access-Control-Allow-Origin', allowOrigin);
  reply.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (request.method === 'OPTIONS') return reply.code(204).send();
});

fastify.get('/api/payments/config', async () => paymentService.getPublicConfig());

fastify.post('/api/payments/create-order', async (request, reply) => {
  const body = (request.body ?? {}) as { packId?: string; note?: string; customAmountInr?: number };
  const result = await paymentService.createOrder(
    body.packId ?? '',
    body.note ?? '',
    body.customAmountInr
  );
  return reply.code(result.ok ? 200 : 400).send(result);
});

fastify.post('/api/payments/verify', async (request, reply) => {
  const body = (request.body ?? {}) as {
    packId?: string;
    orderId?: string;
    paymentId?: string;
    signature?: string;
    supporterName?: string;
    note?: string;
  };
  const authHeader = request.headers.authorization ?? '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const result = await paymentService.verifyAndFulfill({
    packId: body.packId ?? '',
    orderId: body.orderId ?? '',
    paymentId: body.paymentId ?? '',
    signature: body.signature ?? '',
    accessToken,
    supporterName: body.supporterName,
    note: body.note,
  });
  return reply.code(result.ok ? 200 : 400).send(result);
});

fastify.post('/api/payments/claim-pack', async (request, reply) => {
  const body = (request.body ?? {}) as { packItemId?: string };
  const authHeader = request.headers.authorization ?? '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const result = await paymentService.claimPackWithCredit(accessToken, body.packItemId ?? '');
  return reply.code(result.ok ? 200 : 400).send(result);
});

const makePlayer = (
  id: string,
  name: string,
  isHost: boolean,
  isAdmin: boolean,
  flexAura?: string,
  flexTitle?: string
): Player => ({
  id,
  name: name.trim() || 'Guest',
  avatarSeed: `${name}-${id.slice(0, 4)}`,
  isHost,
  isConductor: false,
  isConnected: true,
  isMuted: false,
  isAdmin,
  flexAura: flexAura?.trim().slice(0, 24) || 'emerald',
  flexTitle: flexTitle?.trim().slice(0, 32) || 'night-owl',
});

function deliverSummonToOnlineAdmin(alert: AdminSummonAlert): boolean {
  if (onlineAdminSockets.size === 0) return false;

  const notifiedTokens = new Set<string>();
  const label = alert.roomCode ? `🚀 Join Room ${alert.roomCode}` : '🚀 Open AfterHours';
  const chatText = `${alert.fromName} summoned you${alert.roomCode ? ` to Room ${alert.roomCode} (${alert.gameId})` : ''}: "${alert.note}"`;

  for (const [sockId, adminToken] of onlineAdminSockets.entries()) {
    io.to(sockId).emit('dev:adminSummon', alert);

    if (!notifiedTokens.has(adminToken)) {
      notifiedTokens.add(adminToken);
      const ident = socketToIdentity.get(sockId);
      const adminRoom = ident ? roomRegistry.getRoom(ident.code) : undefined;
      if (adminRoom) {
        void adminRoom.pushAdminSummonToChat(
          adminToken,
          chatText,
          alert.joinUrl,
          label,
          alert.roomCode || undefined
        );
      }
    }
  }
  return true;
}

io.on('connection', (socket) => {
  const deviceId =
    (socket.handshake.auth?.deviceId as string | undefined)?.trim() || socket.id;
  socketToDevice.set(socket.id, deviceId);

  const getIdentity = () => socketToIdentity.get(socket.id);
  const getRoom = () => {
    const ident = getIdentity();
    return ident ? roomRegistry.getRoom(ident.code) : undefined;
  };
  const myPlayerId = () => getIdentity()?.playerId ?? socket.id;

  const bindIdentity = (code: string, playerId: string) => {
    socketToIdentity.set(socket.id, { code, playerId });
    void socket.join(playerId);
    if (verifiedAdminTokens.has(playerId)) {
      onlineAdminSockets.set(socket.id, playerId);
    }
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
    ack(roomRegistry.getStats(getUniqueOnlineCount(), env.hasLiveKit));
  });

  socket.on('server:listPublicRooms', (ack) => {
    ack(roomRegistry.listPublicRooms());
  });

  socket.on('admin:verifyPin', ({ pin, playerToken }, ack) => {
    const ok = pin.trim() === env.adminPin;
    if (ok && playerToken) {
      verifiedAdminTokens.add(playerToken);
      onlineAdminSockets.set(socket.id, playerToken);
    }
    ack({ ok });
  });

  socket.on('auth:identify', async ({ accessToken, playerToken }, ack) => {
    const res = await supabaseStats.identifyPlayer(playerToken, accessToken);
    ack?.(res);
  });

  socket.on('admin:claimHost', () => {
    if (!onlineAdminSockets.has(socket.id)) return;
    void getRoom()?.claimAdminHost(myPlayerId());
  });

  socket.on('admin:replySummon', async ({ roomCode, text }, ack) => {
    if (!onlineAdminSockets.has(socket.id)) {
      return ack({ ok: false, message: 'Admin verification required.' });
    }
    const cleanCode = roomCode.trim().toUpperCase().slice(0, 4);
    const cleanText = text.trim().slice(0, 220);
    if (!cleanCode || !cleanText) {
      return ack({ ok: false, message: 'Write a quick reply first!' });
    }
    if (!devContact.canReplyToRoom(cleanCode)) {
      return ack({ ok: false, message: 'You can only reply to rooms that summoned you first.' });
    }
    const targetRoom = roomRegistry.getRoom(cleanCode);
    if (!targetRoom) {
      return ack({ ok: false, message: `Room ${cleanCode} is no longer open.` });
    }
    await targetRoom.pushDevReply('Dev (mohh)', cleanText);
    ack({ ok: true, message: `Reply delivered to Room ${cleanCode}!` });
  });

  socket.on('dev:summon', async (payload, ack) => {
    ack(await devContact.handleSummon(myPlayerId(), payload, deliverSummonToOnlineAdmin));
  });

  socket.on('dev:feedback', async (payload, ack) => {
    ack(await devContact.handleFeedback(myPlayerId(), payload));
  });

  socket.on(
    'room:create',
    ({ playerName, gameId, playerToken, isPublic, startInLounge, flexAura, flexTitle }, ack) => {
      try {
        const id = playerToken || socket.id;
        const isAdmin =
          verifiedAdminTokens.has(id) && playerName.trim().toLowerCase() === 'mohh';
        const room = roomRegistry.createRoom(
          makePlayer(id, playerName, true, isAdmin, flexAura, flexTitle),
          gameId,
          { isPublic, startInLounge }
        );
        bindIdentity(room.state.code, id);
        room.broadcastSync();
        ack({ ok: true, code: room.state.code });
      } catch (err) {
        ack({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on('room:join', async ({ code, playerName, playerToken, flexAura, flexTitle }, ack) => {
    const id = playerToken || socket.id;
    const room = roomRegistry.getRoom(code);
    if (!room) return ack({ ok: false, error: 'Room not found' });
    try {
      const isAdmin =
        verifiedAdminTokens.has(id) && playerName.trim().toLowerCase() === 'mohh';
      bindIdentity(room.state.code, id);
      await room.addPlayer(makePlayer(id, playerName, false, isAdmin, flexAura, flexTitle));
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
  socket.on('player:updateFlex', ({ flexAura, flexTitle }) =>
    void getRoom()?.updatePlayerFlex(myPlayerId(), flexAura, flexTitle)
  );
  socket.on('game:start', () => void getRoom()?.startGame(myPlayerId()).catch((e: Error) => socket.emit('room:error', e.message)));
  socket.on('game:stop', () => void getRoom()?.stopToLobby(myPlayerId()));
  socket.on('game:resetToLobby', () => void getRoom()?.stopToLobby(myPlayerId()));
  socket.on('game:action', (a) => void getRoom()?.handleGameAction(myPlayerId(), a));
  socket.on('conductor:advancePhase', () => void getRoom()?.advancePhase(myPlayerId()));

  // Sprint 3B: Room-under-Room Side Booths, Synced Jukebox & Icebreakers
  socket.on('lounge:createBooth', (name) => void getRoom()?.createBooth(myPlayerId(), name));
  socket.on('lounge:closeBooth', (boothId) => void getRoom()?.closeBooth(myPlayerId(), boothId));
  socket.on('lounge:joinSpace', (spaceId) => void getRoom()?.joinLoungeSpace(myPlayerId(), spaceId));
  socket.on('lounge:setTrack', ({ urlOrId, title }) => void getRoom()?.setJukeboxTrack(myPlayerId(), urlOrId, title));
  socket.on('lounge:togglePlayback', (play) => void getRoom()?.toggleJukeboxPlayback(play));
  socket.on('lounge:clearTrack', () => void getRoom()?.clearJukeboxTrack());
  socket.on('lounge:drawIcebreaker', (mood) => void getRoom()?.drawIcebreaker(myPlayerId(), mood));

  // Sprint 6A: Space-Scoped 2-Player Duels & Challenges
  socket.on('duo:challenge', ({ targetId, gameId, privateBooth }) =>
    void getRoom()?.challengeDuo(myPlayerId(), targetId, gameId, privateBooth)
  );
  socket.on('duo:respondChallenge', ({ challengeId, accept }) =>
    void getRoom()?.respondDuoChallenge(myPlayerId(), challengeId, accept)
  );
  socket.on('duo:cancelChallenge', (challengeId) =>
    void getRoom()?.cancelDuoChallenge(myPlayerId(), challengeId)
  );
  socket.on('duo:action', (action) => void getRoom()?.handleDuoAction(myPlayerId(), action));
  socket.on('duo:rematch', () => void getRoom()?.rematchDuo(myPlayerId()));
  socket.on('duo:challengeWinner', () => void getRoom()?.challengeDuoWinner(myPlayerId()));
  socket.on('duo:leaveMatch', () => void getRoom()?.leaveDuoMatch(myPlayerId()));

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
    socketToDevice.delete(socket.id);
    onlineAdminSockets.delete(socket.id);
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