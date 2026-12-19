import { DuoGameId, Player } from '@nightfall/shared';

export interface SanitizedDuoState {
  status: 'PLAYING' | 'FINISHED';
  winnerId: string | null;
  coOpWin?: boolean;
  draw?: boolean;
  headline?: string;
  scores: [number, number];
  view: unknown;
}

export interface IDuoGameEngine<TState = unknown> {
  readonly gameId: DuoGameId;
  readonly title: string;
  initMatch(players: [Player, Player]): TState;
  handleAction(state: TState, playerId: string, action: unknown): boolean;
  sanitizeForViewer(state: TState, viewerId: string): SanitizedDuoState;
  getNextTimeoutMs?(state: TState): number | null;
  handleTimeout?(state: TState): boolean;
}