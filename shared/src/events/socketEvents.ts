import { ChatMessage, ConductorMode, MafiaSettings, RoomPoll, RoomState, ThemeId } from '../contracts/room.types.js';
import { GamePhaseSnapshot } from '../contracts/gameEngine.js';
// import { SfuSessionDescription, VoiceInitResponse, VoiceSyncResponse } from '../contracts/voice.types.js';
import { IncomingVoiceSignal, VoiceSignalPayload } from '../contracts/voice.types.js';

export interface PersonalizedGamePayload {
  room: RoomState;
  phase: GamePhaseSnapshot | null;
  gameView: unknown;
  chat: ChatMessage[];
  poll: RoomPoll | null;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { playerName: string; gameId: string; playerToken: string },
    ack: (res: { ok: boolean; code?: string; error?: string }) => void
  ) => void;
  'room:join': (
    payload: { code: string; playerName: string; playerToken: string },
    ack: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:reconnect': (
    payload: { code: string; playerToken: string },
    ack: (res: { ok: boolean }) => void
  ) => void;
  'room:leave': () => void;
  'room:kick': (targetId: string) => void;
  'room:updateSettings': (payload: {
    conductorMode?: ConductorMode;
    theme?: ThemeId;
    mafiaSettings?: Partial<MafiaSettings>;
  }) => void;
  'room:claimConductor': () => void;
  'game:start': () => void;
  'game:stop': () => void;
  'game:resetToLobby': () => void;
  'game:action': (action: unknown) => void;
  'conductor:advancePhase': () => void;
  'chat:send': (text: string) => void;
  'poll:createKick': (targetId: string) => void;
  'poll:createCustom': (payload: { question: string; options: string[] }) => void;
  'poll:vote': (optionIndex: number) => void;
  // 'voice:init': (ack: (res: VoiceInitResponse) => void) => void;
  // 'voice:publishTrack': (
  //   payload: { sessionDescription: SfuSessionDescription; mid: string },
  //   ack: (res: VoiceSyncResponse) => void
  // ) => void;
  // 'voice:syncSubscriptions': (ack: (res: VoiceSyncResponse) => void) => void;
  // 'voice:renegotiate': (
  //   payload: { sessionDescription: SfuSessionDescription },
  //   ack: (res: { ok: boolean }) => void
  // ) => void;
  'voice:signal': (payload: VoiceSignalPayload) => void;
  'voice:toggleMute': (isMuted: boolean) => void;
}

export interface ServerToClientEvents {
  'room:sync': (payload: PersonalizedGamePayload) => void;
  'room:error': (message: string) => void;
  'room:kicked': (reason: string) => void;
  'voice:signal': (payload: IncomingVoiceSignal) => void;
  'voice:matrixUpdated': () => void;
}