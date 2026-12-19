// Types for Space-Scoped 2-Player Duels, Private Booth Challenges & Anti-Spoiler Spectating

export type DuoGameId =
  | 'mind-meld'
  | 'poison-cup'
  | 'fuse-rush'
  | 'infinity-xo'
  | 'radar-strike';

export interface DuoSeat {
  id: string;
  name: string;
  score: number;
}

export interface DuoChallenge {
  id: string;
  gameId: DuoGameId;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  privateBooth: boolean;
  createdAt: number;
  expiresAt: number;
}

export interface MindMeldRound {
  round: number;
  words: [string, string];
  matched: boolean;
}

export interface MindMeldView {
  round: number;
  maxRounds: number;
  sparkPrompt: string;
  history: MindMeldRound[];
  submitted: [boolean, boolean];
  myDraftSubmittedWord: string | null;
  coOpWin: boolean;
}

export interface PoisonCupView {
  round: number;
  winTarget: number;
  phase: 'SET_POISON' | 'CHOOSE_CUP' | 'REVEAL';
  setterIndex: 0 | 1;
  drinkerIndex: 0 | 1;
  taunt: string;
  poisonedCup: number | null;
  pickedCup: number | null;
  lastOutcome: 'SURVIVED' | 'POISONED' | null;
}

export interface FuseRushHistoryEntry {
  playerName: string;
  word: string;
  prompt: string;
}

export interface FuseRushView {
  prompt: string;
  holderIndex: 0 | 1;
  hearts: [number, number];
  maxHearts: number;
  turnDeadline: number;
  turnDurationMs: number;
  turnCount: number;
  history: FuseRushHistoryEntry[];
  lastEvent: string;
  lastError: string | null;
}

export interface InfinityXOView {
  round: number;
  winTarget: number;
  turnIndex: 0 | 1;
  // Ordered oldest -> newest (max 3 marks per player; index 0 fades on next move!)
  marks: [number[], number[]];
  fadingCell: number | null;
  winningLine: number[] | null;
  roundWinnerIndex: 0 | 1 | null;
  phase: 'PLAYING' | 'ROUND_OVER';
}

export interface RadarShip {
  id: 'carrier' | 'cruiser' | 'sub';
  name: string;
  size: number;
  cells: number[];
  sunk: boolean;
}

export interface RadarShot {
  cell: number;
  hit: boolean;
}

export interface RadarBoardView {
  shotsReceived: RadarShot[];
  sunkShips: RadarShip[];
  // Strictly null for opponents & spectators until FINISHED (zero voice spoilers!)
  allShips: RadarShip[] | null;
  shipsRemaining: number;
}

export interface RadarStrikeView {
  gridSize: number;
  phase: 'SETUP' | 'BATTLE' | 'FINISHED';
  ready: [boolean, boolean];
  turnIndex: 0 | 1;
  boards: [RadarBoardView, RadarBoardView];
  lastEvent: string;
}

export interface DuoMatchView {
  id: string;
  gameId: DuoGameId;
  spaceId: string;
  players: [DuoSeat, DuoSeat];
  status: 'PLAYING' | 'FINISHED';
  winnerId: string | null;
  coOpWin?: boolean;
  draw?: boolean;
  headline?: string;
  view: unknown;
}

export interface OtherSpaceDuelSummary {
  spaceId: string;
  spaceName: string;
  gameId: DuoGameId;
  playerNames: [string, string];
}

export interface DuoSpaceSnapshot {
  activeMatch: DuoMatchView | null;
  incomingChallenges: DuoChallenge[];
  outgoingChallenge: DuoChallenge | null;
  otherSpaceMatches: OtherSpaceDuelSummary[];
}