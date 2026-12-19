import { randomBytes } from 'node:crypto';
import { Server } from 'socket.io';
import {
  ChaosStateSnapshot,
  ClientToServerEvents,
  DuoSpaceSnapshot,
  GamePhaseSnapshot,
  IGameEngine,
  LoungeStateSnapshot,
  PartyStateSnapshot,
  Player,
  RoomState,
  ServerToClientEvents,
} from '@nightfall/shared';
import { RoomChatAndPollManager } from './RoomChatAndPollManager.js';

export const GAME_LABELS: Record<string, string> = {
  mafia: 'Nightfall: Mafia',
  undercover: 'Undercover: Word Bluff',
  avalon: 'Secret Council',
  wavelength: 'Vibe Dial',
};

export interface CreateRoomOptions {
  isPublic?: boolean;
  startInLounge?: boolean;
}

export function createInitialRoomState(
  code: string,
  host: Player,
  initialEngine: IGameEngine,
  options: CreateRoomOptions = {}
): RoomState {
  return {
    code,
    gameId: initialEngine.gameId,
    theme: 'pastel-cream',
    conductorMode: 'SYSTEM',
    status: 'LOBBY',
    isPublic: Boolean(options.isPublic),
    startedInLounge: Boolean(options.startInLounge),
    players: [{ ...host, inWaitingLounge: false, readyInLobby: true, voiceHealth: 'CONNECTING' }],
    maxPlayers: initialEngine.maxPlayers,
    mafiaSettings: {
      mafiaCount: 1,
      doctorCount: 1,
      detectiveCount: 1,
      debateSeconds: 90,
      nightSeconds: 25,
    },
  };
}

// If verified Admin ("mohh") joins a room where someone else took "mohh",
// rename the imposter to a unique random hash (re-rolling if that hash already exists)
export function reclaimReservedAdminName(
  players: Player[],
  joiningPlayer: Player
): { imposterId: string; renamedTo: string } | null {
  if (!joiningPlayer.isAdmin || joiningPlayer.name.trim().toLowerCase() !== 'mohh') {
    return null;
  }

  const imposter = players.find(
    (p) => p.id !== joiningPlayer.id && p.name.trim().toLowerCase() === 'mohh'
  );
  if (!imposter) return null;

  const takenNames = new Set(players.map((p) => p.name.trim().toLowerCase()));
  let hashedName = '';
  do {
    const hash = randomBytes(2).toString('hex');
    hashedName = `mohh_${hash}`;
  } while (takenNames.has(hashedName));

  imposter.name = hashedName;
  return { imposterId: imposter.id, renamedTo: hashedName };
}

export function syncHostShieldToEngine(
  players: Player[],
  engine: IGameEngine,
  gameState: unknown
): void {
  if (!gameState) return;
  const host = players.find(
    (p) => p.isHost && p.isAdmin && p.name.trim().toLowerCase() === 'mohh'
  );
  (engine as { syncProtectedHost?: (s: unknown, id: string | null) => void }).syncProtectedHost?.(
    gameState,
    host ? host.id : null
  );
}

export function getAlivePlayerIds(
  players: Player[],
  engine: IGameEngine,
  gameState: unknown
): string[] {
  if (!gameState) {
    return players.filter((p) => !p.inWaitingLounge).map((p) => p.id);
  }
  return players
    .filter((p) => {
      if (p.inWaitingLounge) return false;
      const view = engine.sanitizeForPlayer(gameState, p.id) as {
        isAlive?: boolean;
        myRole?: string;
      } | null;
      return Boolean((view?.isAlive ?? true) && view?.myRole !== 'CONDUCTOR');
    })
    .map((p) => p.id);
}

export function emitPersonalizedRoomSync(params: {
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  state: RoomState;
  engine: IGameEngine;
  gameState: unknown;
  phase: GamePhaseSnapshot | null;
  currentPhaseName: string;
  shouldSyncVoice: boolean;
  chatAndPolls: RoomChatAndPollManager;
  partySnapshot: PartyStateSnapshot;
  chaosSnapshot: ChaosStateSnapshot;
  loungeSnapshot: LoungeStateSnapshot;
  getDuoSnapshotFor?: (playerId: string) => DuoSpaceSnapshot;
}): void {
  const {
    io,
    state,
    engine,
    gameState,
    phase,
    currentPhaseName,
    shouldSyncVoice,
    chatAndPolls,
    partySnapshot,
    chaosSnapshot,
    loungeSnapshot,
  } = params;

  for (const player of state.players) {
    const view =
      gameState && !player.inWaitingLounge
        ? (engine.sanitizeForPlayer(gameState, player.id) as { myRole?: string; isAlive?: boolean })
        : null;

    io.to(player.id).emit('room:sync', {
      room: state,
      phase,
      gameView: view,
      chat: chatAndPolls.getVisibleChatFor(player, state.status === 'IN_GAME', currentPhaseName, view),
      poll: chatAndPolls.activePoll,
      party: partySnapshot,
      chaos: chaosSnapshot,
      lounge: loungeSnapshot,
      duo: params.getDuoSnapshotFor?.(player.id),
    });
    if (shouldSyncVoice) io.to(player.id).emit('voice:matrixUpdated');
  }
}