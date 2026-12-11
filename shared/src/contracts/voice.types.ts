export interface LiveKitTokenResponse {
  ok: boolean;
  url?: string;
  token?: string;
  error?: string;
}

export type SoundCueId =
  | 'GAVEL'
  | 'BASS_DROP'
  | 'CRICKETS'
  | 'GASP'
  | 'DRUM_ROLL'
  | 'SAD_TROMBONE'
  | 'AIRHORN'
  | 'BOING'
  | 'VINE_BOOM';

export interface ReactionEvent {
  id: string;
  senderName: string;
  emoji: string;
}

export interface SoundCueEvent {
  senderName: string;
  cue: SoundCueId;
}

export interface GhostOmenEvent {
  omen: string;
  castByCount: number;
}

export interface PartyStateSnapshot {
  susVotes: Record<string, string[]>;
  ghostOmenVotes: Record<string, string>;
  ghostHauntUsed: boolean;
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