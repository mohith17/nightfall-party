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
  | { type: 'NIGHT_TARGET'; targetId: string }
  | { type: 'DAY_VOTE'; targetId: string | null }
  | { type: 'SKIP_DEBATE' }
  | { type: 'CONDUCTOR_WHISPER'; channel: ConductorWhisperChannel };

export interface MafiaPlayerView {
  id: string;
  isAlive: boolean;
  role: MafiaRole | 'UNKNOWN';
  votesReceived: number;
  hasVoted: boolean;
}

export interface MafiaClientView {
  phase: MafiaPhase;
  round: number;
  myRole: MafiaRole | 'CONDUCTOR';
  isAlive: boolean;
  players: MafiaPlayerView[];
  selectedTargetId: string | null;
  hasVotedToday: boolean;
  debateSkipCount: number;
  aliveCount: number;
  hasSkippedDebate: boolean;
  detectiveReport: { targetId: string; isMafia: boolean } | null;
  morningHeadline: string | null;
  winner: 'TOWN' | 'MAFIA' | null;
  conductorChannel: ConductorWhisperChannel;
}