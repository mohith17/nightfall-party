import {
  ChatChannel,
  ChatMessage,
  ConductorMode,
  MafiaSettings,
  PublicRoomSummary,
  RoomPoll,
  RoomState,
  ThemeId,
  VoiceHealthStatus,
} from '../contracts/room.types.js';
import { GamePhaseSnapshot } from '../contracts/gameEngine.js';
import {
  ChaosMutatorId,
  ChaosStateSnapshot,
  GhostOmenEvent,
  LiveKitTokenResponse,
  MatchRecapPayload,
  PartyStateSnapshot,
  ReactionEvent,
  ServerStatsPayload,
  SoundCueEvent,
  SoundCueId,
} from '../contracts/voice.types.js';
import {
  AdminSummonAlert,
  DevActionResponse,
  DevFeedbackPayload,
  DevSummonPayload,
} from '../contracts/dev.types.js';
import { IcebreakerMood, LoungeStateSnapshot } from '../contracts/lounge.types.js';
import { DuoGameId, DuoSpaceSnapshot } from '../contracts/duo.types.js';

export interface PersonalizedGamePayload {
  room: RoomState;
  phase: GamePhaseSnapshot | null;
  gameView: unknown;
  chat: ChatMessage[];
  poll: RoomPoll | null;
  party: PartyStateSnapshot;
  chaos: ChaosStateSnapshot;
  lounge: LoungeStateSnapshot;
  duo?: DuoSpaceSnapshot;
}

export interface ClientToServerEvents {
  'server:getStats': (ack: (stats: ServerStatsPayload) => void) => void;
  'server:listPublicRooms': (ack: (rooms: PublicRoomSummary[]) => void) => void;
  'admin:verifyPin': (
    payload: { pin: string; playerToken: string },
    ack: (res: { ok: boolean }) => void
  ) => void;
  'auth:identify': (
    payload: { accessToken: string | null; playerToken: string },
    ack?: (res: { ok: boolean; userId?: string }) => void
  ) => void;
  'admin:claimHost': () => void;
  'admin:replySummon': (
    payload: { roomCode: string; text: string },
    ack: (res: DevActionResponse) => void
  ) => void;
  'dev:summon': (payload: DevSummonPayload, ack: (res: DevActionResponse) => void) => void;
  'dev:feedback': (payload: DevFeedbackPayload, ack: (res: DevActionResponse) => void) => void;
  'room:create': (
    payload: {
      playerName: string;
      gameId: string;
      playerToken: string;
      isPublic?: boolean;
      startInLounge?: boolean;
      flexAura?: string;
      flexTitle?: string;
    },
    ack: (res: { ok: boolean; code?: string; error?: string }) => void
  ) => void;
  'room:join': (
    payload: {
      code: string;
      playerName: string;
      playerToken: string;
      flexAura?: string;
      flexTitle?: string;
    },
    ack: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:reconnect': (
    payload: { code: string; playerToken: string },
    ack: (res: { ok: boolean }) => void
  ) => void;
  'room:leave': () => void;
  'room:kick': (targetId: string) => void;
  'room:transferHost': (targetId: string) => void;
  'room:switchGame': (gameId: string) => void;
  'room:setPublic': (isPublic: boolean) => void;
  'room:returnToLobby': () => void;
  'room:bringAllToLobby': () => void;
  'room:setChaosMutator': (mutator: ChaosMutatorId) => void;
  'room:updateSettings': (payload: {
    conductorMode?: ConductorMode;
    theme?: ThemeId;
    mafiaSettings?: Partial<MafiaSettings>;
  }) => void;
  'room:claimConductor': () => void;
  'player:updateFlex': (payload: { flexAura: string; flexTitle: string }) => void;
  'game:start': () => void;
  'game:stop': () => void;
  'game:resetToLobby': () => void;
  'game:action': (action: unknown) => void;
  'conductor:advancePhase': () => void;
  'chat:send': (payload: string | { text: string; channel?: ChatChannel }) => void;
  'chat:edit': (payload: { messageId: string; text: string }) => void;
  'chat:delete': (messageId: string) => void;
  'poll:createKick': (targetId: string) => void;
  'poll:createCustom': (payload: { question: string; options: string[] }) => void;
  'poll:vote': (optionIndex: number) => void;
  'voice:getToken': (ack: (res: LiveKitTokenResponse) => void) => void;
  'voice:trackPublished': () => void;
  'voice:resync': () => void;
  'voice:reportSpeaking': (deltaMs: number) => void;
  'voice:toggleMute': (isMuted: boolean) => void;
  'voice:reportHealth': (status: VoiceHealthStatus) => void;
  'voice:nudgePlayer': (targetId: string) => void;
  'party:react': (emoji: string) => void;
  'party:sound': (cue: SoundCueId) => void;
  'party:toggleSus': (targetId: string) => void;
  'party:ghostVote': (omen: string) => void;
  'party:anonWhisper': (text: string) => void;
  'lounge:createBooth': (name: string) => void;
  'lounge:closeBooth': (boothId: string) => void;
  'lounge:joinSpace': (spaceId: string) => void;
  'lounge:setTrack': (payload: { urlOrId: string; title?: string }) => void;
  'lounge:togglePlayback': (play: boolean) => void;
  'lounge:clearTrack': () => void;
  'lounge:drawIcebreaker': (mood: IcebreakerMood) => void;
  // Sprint 6A: Space-Scoped 2-Player Duels & Challenges
  'duo:challenge': (payload: { targetId: string; gameId: DuoGameId; privateBooth?: boolean }) => void;
  'duo:respondChallenge': (payload: { challengeId: string; accept: boolean }) => void;
  'duo:cancelChallenge': (challengeId: string) => void;
  'duo:action': (action: unknown) => void;
  'duo:rematch': () => void;
  'duo:challengeWinner': () => void;
  'duo:leaveMatch': () => void;
}

export interface ServerToClientEvents {
  'room:sync': (payload: PersonalizedGamePayload) => void;
  'room:error': (message: string) => void;
  'room:kicked': (reason: string) => void;
  'voice:matrixUpdated': () => void;
  'voice:nudged': (payload: { fromName: string }) => void;
  'dev:adminSummon': (alert: AdminSummonAlert) => void;
  'dev:adminReply': (payload: { fromName: string; text: string }) => void;
  'party:reaction': (payload: ReactionEvent) => void;
  'party:soundCue': (payload: SoundCueEvent) => void;
  'party:ghostOmen': (payload: GhostOmenEvent) => void;
  'party:recap': (payload: MatchRecapPayload) => void;
  'profile:statsUpdated': () => void;
}