import { ConductorMode, RoomState, ThemeId } from '../contracts/room.types.js';
import { GamePhaseSnapshot } from '../contracts/gameEngine.js';

export interface PersonalizedGamePayload {
  room: RoomState;
  phase: GamePhaseSnapshot | null;
  gameView: unknown; // Sanitized per-player state (hides secret roles)
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { playerName: string; gameId: string },
    ack: (res: { ok: boolean; code?: string; error?: string }) => void
  ) => void;
  'room:join': (
    payload: { code: string; playerName: string },
    ack: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:updateSettings': (payload: { conductorMode?: ConductorMode; theme?: ThemeId }) => void;
  'room:claimConductor': () => void;
  'game:start': () => void;
  'game:action': (action: unknown) => void;
  'conductor:advancePhase': () => void;
}

export interface ServerToClientEvents {
  'room:sync': (payload: PersonalizedGamePayload) => void;
  'room:error': (message: string) => void;
}