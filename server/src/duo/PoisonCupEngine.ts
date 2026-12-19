import { Player, PoisonCupView } from '@nightfall/shared';
import { IDuoGameEngine, SanitizedDuoState } from './IDuoGameEngine.js';

interface PoisonCupState {
  playerIds: [string, string];
  playerNames: [string, string];
  scores: [number, number];
  winTarget: number;
  round: number;
  setterIndex: 0 | 1;
  phase: 'SET_POISON' | 'CHOOSE_CUP' | 'REVEAL';
  poisonedCup: number | null;
  pickedCup: number | null;
  taunt: string;
  lastOutcome: 'SURVIVED' | 'POISONED' | null;
  status: 'PLAYING' | 'FINISHED';
  winnerId: string | null;
  headline: string;
}

export class PoisonCupEngine implements IDuoGameEngine<PoisonCupState> {
  readonly gameId = 'poison-cup' as const;
  readonly title = 'Poison Cup';

  initMatch(players: [Player, Player]): PoisonCupState {
    return {
      playerIds: [players[0].id, players[1].id],
      playerNames: [players[0].name, players[1].name],
      scores: [0, 0],
      winTarget: 3,
      round: 1,
      setterIndex: 0,
      phase: 'SET_POISON',
      poisonedCup: null,
      pickedCup: null,
      taunt: '',
      lastOutcome: null,
      status: 'PLAYING',
      winnerId: null,
      headline: '',
    };
  }

  handleAction(state: PoisonCupState, playerId: string, rawAction: unknown): boolean {
    if (state.status !== 'PLAYING') return false;
    const seatIdx = state.playerIds.indexOf(playerId);
    if (seatIdx === -1) return false;

    const action = rawAction as { type?: string; cup?: number; taunt?: string } | null;
    const drinkerIndex: 0 | 1 = state.setterIndex === 0 ? 1 : 0;

    if (action?.type === 'SET_POISON' && state.phase === 'SET_POISON' && seatIdx === state.setterIndex) {
      const cup = Number(action.cup);
      if (![0, 1, 2].includes(cup)) return false;
      state.poisonedCup = cup;
      state.taunt = (action.taunt ?? '').trim().slice(0, 70) || 'Pick wisely... I never bluff.';
      state.phase = 'CHOOSE_CUP';
      return true;
    }

    if (action?.type === 'CHOOSE_CUP' && state.phase === 'CHOOSE_CUP' && seatIdx === drinkerIndex) {
      const cup = Number(action.cup);
      if (![0, 1, 2].includes(cup)) return false;

      state.pickedCup = cup;
      const poisoned = cup === state.poisonedCup;
      state.lastOutcome = poisoned ? 'POISONED' : 'SURVIVED';
      state.phase = 'REVEAL';

      const scorer = poisoned ? state.setterIndex : drinkerIndex;
      state.scores[scorer] += 1;

      if (state.scores[scorer] >= state.winTarget) {
        state.status = 'FINISHED';
        state.winnerId = state.playerIds[scorer];
        state.headline = `☠️ ${state.playerNames[scorer]} mastered the Poison Cup (${state.scores[0]}–${state.scores[1]})!`;
      }
      return true;
    }

    if (action?.type === 'NEXT_ROUND' && state.phase === 'REVEAL') {
      state.round += 1;
      state.setterIndex = drinkerIndex;
      state.phase = 'SET_POISON';
      state.poisonedCup = null;
      state.pickedCup = null;
      state.taunt = '';
      state.lastOutcome = null;
      return true;
    }

    return false;
  }

  sanitizeForViewer(state: PoisonCupState, viewerId: string): SanitizedDuoState {
    const drinkerIndex: 0 | 1 = state.setterIndex === 0 ? 1 : 0;
    const isSetter = state.playerIds[state.setterIndex] === viewerId;
    const canSeePoison = isSetter || state.phase === 'REVEAL' || state.status === 'FINISHED';

    const view: PoisonCupView = {
      round: state.round,
      winTarget: state.winTarget,
      phase: state.phase,
      setterIndex: state.setterIndex,
      drinkerIndex,
      taunt: state.taunt,
      // Hidden from Drinker AND Spectators until REVEAL so voice chat stays spoiler-free!
      poisonedCup: canSeePoison ? state.poisonedCup : null,
      pickedCup: state.pickedCup,
      lastOutcome: state.lastOutcome,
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