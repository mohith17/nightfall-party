export type WavelengthTeam = 'CRIMSON' | 'INDIGO';

export type WavelengthPhase =
  | 'PSYCHIC_CLUE'
  | 'TEAM_DIAL'
  | 'OPPONENT_BET'
  | 'REVEAL_SCORE'
  | 'GAME_OVER';

export type WavelengthAction =
  | { type: 'SUBMIT_CLUE'; clue: string }
  | { type: 'MOVE_DIAL'; value: number }
  | { type: 'LOCK_DIAL' }
  | { type: 'PLACE_BET'; side: 'LEFT' | 'RIGHT' }
  | { type: 'SWITCH_TEAM' };

export interface WavelengthPlayerView {
  id: string;
  team: WavelengthTeam;
}

export interface WavelengthClientView {
  phase: WavelengthPhase;
  round: number;
  targetScore: number;
  crimsonScore: number;
  indigoScore: number;
  activeTeam: WavelengthTeam;
  psychicId: string;
  leftLabel: string;
  rightLabel: string;
  clueText: string | null;
  targetCenter: number | null;
  dialPosition: number;
  opponentBet: 'LEFT' | 'RIGHT' | null;
  lastPointsAwarded: {
    teamPoints: number;
    bonusPoint: boolean;
    exactHit: boolean;
  } | null;
  myTeam: WavelengthTeam | 'CONDUCTOR';
  players: WavelengthPlayerView[];
  headline: string | null;
  winner: WavelengthTeam | 'TIE' | null;
}