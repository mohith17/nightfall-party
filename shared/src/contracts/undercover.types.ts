export type UndercoverRole = 'CIVILIAN' | 'UNDERCOVER' | 'MR_WHITE';

export type UndercoverPhase =
  | 'WORD_REVEAL'
  | 'CLUE_ROUND'
  | 'DISCUSSION'
  | 'VOTING'
  | 'MR_WHITE_GUESS'
  | 'ELIMINATION_REVEAL'
  | 'GAME_OVER';

export type UndercoverWinner = 'CIVILIANS' | 'UNDERCOVER' | 'MR_WHITE' | null;

export type UndercoverAction =
  | { type: 'NEXT_SPEAKER' }
  | { type: 'SKIP_DISCUSSION' }
  | { type: 'CAST_VOTE'; targetId: string }
  | { type: 'MR_WHITE_GUESS'; guess: string };

export interface UndercoverPublicPlayer {
  id: string;
  isAlive: boolean;
  role: UndercoverRole | 'UNKNOWN';
  secretWord: string | null;
  votesReceived: number;
  hasVoted: boolean;
}

export interface UndercoverClientView {
  phase: UndercoverPhase;
  round: number;
  myRole: UndercoverRole | 'CONDUCTOR';
  isAlive: boolean;
  myWord: string | null;
  currentSpeakerId: string | null;
  speakerOrder: string[];
  players: UndercoverPublicPlayer[];
  selectedVoteTargetId: string | null;
  hasVotedToday: boolean;
  discussionSkipCount: number;
  aliveCount: number;
  hasSkippedDiscussion: boolean;
  headline: string | null;
  eliminatedPlayerId: string | null;
  eliminatedRole: UndercoverRole | null;
  mrWhitePlayerId: string | null;
  mrWhiteLastGuess: string | null;
  civilianWordReveal: string | null;
  undercoverWordReveal: string | null;
  winner: UndercoverWinner;
}