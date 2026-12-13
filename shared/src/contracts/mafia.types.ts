export type MafiaRole = 'MAFIA' | 'DOCTOR' | 'DETECTIVE' | 'CIVILIAN';

export type MafiaPhase =
  | 'ROLE_REVEAL'
  | 'NIGHT_MAFIA'
  | 'NIGHT_DOCTOR'
  | 'NIGHT_DETECTIVE'
  | 'MORNING_REVEAL'
  | 'DAY_DEBATE'
  | 'DAY_VOTING'
  | 'GAME_OVER';

export type ConductorWhisperChannel = 'ALL' | 'MAFIA' | 'DOCTOR' | 'DETECTIVE';

export type MafiaAction =
  | { type: 'NIGHT_TARGET'; targetId: string | null }
  | { type: 'DAY_VOTE'; targetId: string | null }
  | { type: 'SKIP_DEBATE' }
  | { type: 'SET_LAST_WILL'; text: string }
  | { type: 'CONDUCTOR_WHISPER'; channel: ConductorWhisperChannel };

export interface MafiaPlayerView {
  id: string;
  name: string;
  isAlive: boolean;
  leftGame: boolean;
  role: MafiaRole | 'UNKNOWN';
  votesReceived: number;
  hasVoted: boolean;
  revealedWill: string | null;
}

export interface DetectiveCaseEntry {
  round: number;
  targetId: string;
  targetName: string;
  isMafia: boolean;
}

export interface NightEventNotice {
  id: string;
  title: string;
  message: string;
  tone: 'mafia' | 'doctor' | 'detective' | 'dawn';
}

export interface MafiaClientView {
  phase: MafiaPhase;
  round: number;
  myRole: MafiaRole | 'CONDUCTOR';
  isAlive: boolean;
  players: MafiaPlayerView[];
  selectedTargetId: string | null;
  hasLockedNightAction: boolean;
  nightStatusAlert: string | null;
  nightEventNotice: NightEventNotice | null;
  hasVotedToday: boolean;
  debateSkipCount: number;
  aliveCount: number;
  hasSkippedDebate: boolean;
  myLastWill: string;
  latestTombstone: { playerId: string; playerName: string; will: string } | null;
  detectiveReport: DetectiveCaseEntry | null;
  detectiveHistory: DetectiveCaseEntry[];
  morningHeadline: string | null;
  winner: 'TOWN' | 'MAFIA' | null;
  conductorChannel: ConductorWhisperChannel;
}