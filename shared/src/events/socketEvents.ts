import { ConductorMode, RoomState, ThemeId } from '../contracts/room.types.js';
import { GamePhaseSnapshot } from '../contracts/gameEngine.js';
import { SfuSessionDescription, VoiceInitResponse, VoiceSyncResponse } from '../contracts/voice.types.js';

export interface PersonalizedGamePayload {
  room: RoomState;
  phase: GamePhaseSnapshot | null;
  gameView: unknown;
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
  'voice:init': (ack: (res: VoiceInitResponse) => void) => void;
  'voice:publishTrack': (
    payload: { sessionDescription: SfuSessionDescription; mid: string },
    ack: (res: VoiceSyncResponse) => void
  ) => void;
  'voice:syncSubscriptions': (ack: (res: VoiceSyncResponse) => void) => void;
  'voice:renegotiate': (
    payload: { sessionDescription: SfuSessionDescription },
    ack: (res: { ok: boolean }) => void
  ) => void;
  'voice:toggleMute': (isMuted: boolean) => void;
}

export interface ServerToClientEvents {
  'room:sync': (payload: PersonalizedGamePayload) => void;
  'room:error': (message: string) => void;
  'voice:matrixUpdated': () => void;
}