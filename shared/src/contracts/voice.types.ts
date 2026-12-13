export type ChaosMutatorId =
  | 'NONE'
  | 'JESTER'
  | 'PASS_THE_MIC'
  | 'ANONYMOUS_WHISPER'
  | 'KARMA_TRAP';

export interface ChaosStateSnapshot {
  activeMutator: ChaosMutatorId;
  spotlightPlayerId: string | null;
  spotlightEndsAt: number | null;
  anonWhisperUsedBy: string[];
}

export interface PartyStateSnapshot {
  susVotes: Record<string, string[]>;
  ghostOmenVotes: Record<string, string>;
  ghostHauntUsed: boolean;
}

export interface ReactionEvent {
  id: string;
  senderName: string;
  emoji: string;
}

export type SoundCueId =
  | 'CAT_LAUGH'
  | 'SUS_AMONGUS'
  | 'EMOTIONAL_DAMAGE'
  | 'BRUH_MOMENT'
  | 'COFFIN_DANCE'
  | 'CHAD_SIGMA'
  | 'OMEN'
  | (string & {});

export interface SoundCueEvent {
  senderName: string;
  cue: SoundCueId;
}

export interface GhostOmenEvent {
  omen: string;
  castByCount: number;
}

export interface RecapPlayerAward {
  playerId: string;
  playerName: string;
  role: string;
  isAlive: boolean;
  awardTitle: string;
  awardBadge: string;
  susCount: number;
  speakingSeconds: number;
}

export interface MatchRecapPayload {
  headline: string;
  players: RecapPlayerAward[];
}

export interface LiveKitTokenResponse {
  ok: boolean;
  url?: string;
  token?: string;
  error?: string;
}

export interface ServerStatsPayload {
  activeRooms: number;
  totalPlayers: number;
  connectedDevices: number;
  livekitEnabled: boolean;
  byGame: Record<string, { rooms: number; players: number }>;
}