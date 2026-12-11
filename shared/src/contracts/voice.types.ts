export interface LiveKitTokenResponse {
  ok: boolean;
  url?: string;
  token?: string;
  error?: string;
}

export type SoundCueId = 'GAVEL' | 'BASS_DROP' | 'CRICKETS' | 'GASP';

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
  susVotes: Record<string, string[]>; // targetPlayerId -> array of accuser playerIds
  ghostOmenVotes: Record<string, string>; // ghostPlayerId -> chosen omen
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