import { InfinityXOView, Player } from '@nightfall/shared';
import { IDuoGameEngine, SanitizedDuoState } from './IDuoGameEngine.js';

interface InfinityXOState {
  playerIds: [string, string];
  playerNames: [string, string];
  scores: [number, number];
  winTarget: number;
  round: number;
  starterIndex: 0 | 1;
  turnIndex: 0 | 1;
  marks: [number[], number[]];
  winningLine: number[] | null;
  roundWinnerIndex: 0 | 1 | null;
  phase: 'PLAYING' | 'ROUND_OVER';
  status: 'PLAYING' | 'FINISHED';
  winnerId: string | null;
  headline: string;
}

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function findWinLine(cells: number[]): number[] | null {
  if (cells.length < 3) return null;
  const set = new Set(cells);
  return WIN_LINES.find((line) => line.every((idx) => set.has(idx))) ?? null;
}

export class InfinityXOEngine implements IDuoGameEngine<InfinityXOState> {
  readonly gameId = 'infinity-xo' as const;
  readonly title = 'Infinity X/O';

  initMatch(players: [Player, Player]): InfinityXOState {
    return {
      playerIds: [players[0].id, players[1].id],
      playerNames: [players[0].name, players[1].name],
      scores: [0, 0],
      winTarget: 2,
      round: 1,
      starterIndex: 0,
      turnIndex: 0,
      marks: [[], []],
      winningLine: null,
      roundWinnerIndex: null,
      phase: 'PLAYING',
      status: 'PLAYING',
      winnerId: null,
      headline: '',
    };
  }

  handleAction(state: InfinityXOState, playerId: string, rawAction: unknown): boolean {
    if (state.status !== 'PLAYING') return false;
    const seatIdx = state.playerIds.indexOf(playerId);
    if (seatIdx === -1) return false;

    const action = rawAction as { type?: string; cell?: number } | null;

    if (action?.type === 'PLACE' && state.phase === 'PLAYING' && seatIdx === state.turnIndex) {
      const cell = Number(action.cell);
      if (!Number.isInteger(cell) || cell < 0 || cell > 8) return false;

      // Cell must be empty (cannot place on any occupied tile including own fading tile)
      if (state.marks[0].includes(cell) || state.marks[1].includes(cell)) return false;

      const myMarks = state.marks[seatIdx];
      if (myMarks.length >= 3) {
        myMarks.shift(); // Vanish oldest mark!
      }
      myMarks.push(cell);

      const line = findWinLine(myMarks);
      if (line) {
        state.winningLine = line;
        state.roundWinnerIndex = seatIdx as 0 | 1;
        state.scores[seatIdx] += 1;
        state.phase = 'ROUND_OVER';

        if (state.scores[seatIdx] >= state.winTarget) {
          state.status = 'FINISHED';
          state.winnerId = state.playerIds[seatIdx];
          state.headline = `♾️ ${state.playerNames[seatIdx]} outsmarted the Infinity Grid (${state.scores[0]}–${state.scores[1]})!`;
        }
      } else {
        state.turnIndex = seatIdx === 0 ? 1 : 0;
      }
      return true;
    }

    if (action?.type === 'NEXT_ROUND' && state.phase === 'ROUND_OVER') {
      state.round += 1;
      state.starterIndex = state.starterIndex === 0 ? 1 : 0;
      state.turnIndex = state.starterIndex;
      state.marks = [[], []];
      state.winningLine = null;
      state.roundWinnerIndex = null;
      state.phase = 'PLAYING';
      return true;
    }

    return false;
  }

  sanitizeForViewer(state: InfinityXOState): SanitizedDuoState {
    const activeMarks = state.marks[state.turnIndex];
    const fadingCell =
      state.phase === 'PLAYING' && activeMarks.length >= 3 ? activeMarks[0] : null;

    const view: InfinityXOView = {
      round: state.round,
      winTarget: state.winTarget,
      turnIndex: state.turnIndex,
      marks: [[...state.marks[0]], [...state.marks[1]]],
      fadingCell,
      winningLine: state.winningLine,
      roundWinnerIndex: state.roundWinnerIndex,
      phase: state.phase,
    };

    return {
      status: state.status,
      winnerId: state.winnerId,
      headline: state.headline || undefined,
      scores: [state.scores[0], state.scores[1]],
      view,
    };
  }
}