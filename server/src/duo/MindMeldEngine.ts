import { randomInt } from 'node:crypto';
import { MindMeldRound, MindMeldView, Player } from '@nightfall/shared';
import { IDuoGameEngine, SanitizedDuoState } from './IDuoGameEngine.js';

interface MindMeldState {
  playerIds: [string, string];
  round: number;
  maxRounds: number;
  sparkPrompt: string;
  history: MindMeldRound[];
  pendingWords: [string | null, string | null];
  status: 'PLAYING' | 'FINISHED';
  coOpWin: boolean;
  headline: string;
}

const SPARK_PROMPTS = [
  'Round 1: Type ANY random word — then bridge the gap between your two words!',
  'Round 1 Spark: Think of a 2 AM craving, then converge!',
  'Round 1 Spark: Think of an Indian city or travel vibe, then converge!',
  'Round 1 Spark: Think of a movie, show, or character — then meet in the middle!',
  'Round 1 Spark: Think of an everyday object near you, then converge!',
];

function normalizeWord(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ');
}

export class MindMeldEngine implements IDuoGameEngine<MindMeldState> {
  readonly gameId = 'mind-meld' as const;
  readonly title = 'Mind Meld';

  initMatch(players: [Player, Player]): MindMeldState {
    return {
      playerIds: [players[0].id, players[1].id],
      round: 1,
      maxRounds: 8,
      sparkPrompt: SPARK_PROMPTS[randomInt(0, SPARK_PROMPTS.length)],
      history: [],
      pendingWords: [null, null],
      status: 'PLAYING',
      coOpWin: false,
      headline: '',
    };
  }

  handleAction(state: MindMeldState, playerId: string, rawAction: unknown): boolean {
    if (state.status !== 'PLAYING') return false;
    const seatIdx = state.playerIds.indexOf(playerId);
    if (seatIdx === -1) return false;

    const action = rawAction as { type?: string; word?: string } | null;
    if (action?.type !== 'SUBMIT_WORD') return false;

    const displayWord = (action.word ?? '').trim().replace(/\s+/g, ' ').slice(0, 26);
    const norm = normalizeWord(displayWord);
    if (!norm) return false;

    // Prevent reusing a word already revealed in previous rounds
    const alreadyUsed = state.history.some(
      (r) => normalizeWord(r.words[0]) === norm || normalizeWord(r.words[1]) === norm
    );
    if (alreadyUsed) return false;

    state.pendingWords[seatIdx] = displayWord;

    // Both players locked in — reveal simultaneously!
    if (state.pendingWords[0] && state.pendingWords[1]) {
      const w0 = state.pendingWords[0];
      const w1 = state.pendingWords[1];
      const matched = normalizeWord(w0) === normalizeWord(w1);

      state.history.push({ round: state.round, words: [w0, w1], matched });
      state.pendingWords = [null, null];

      if (matched) {
        state.status = 'FINISHED';
        state.coOpWin = true;
        const tier =
          state.round <= 2
            ? 'Telepathic Twins'
            : state.round <= 4
              ? 'Synced Wavelength'
              : 'Chaos Convergence';
        state.headline = `🧠 MIND MELD on "${w0}" in ${state.round} round${state.round > 1 ? 's' : ''} (${tier})!`;
      } else if (state.round >= state.maxRounds) {
        state.status = 'FINISHED';
        state.coOpWin = false;
        state.headline = '💀 8 rounds and still on two different planets!';
      } else {
        state.round += 1;
      }
    }

    return true;
  }

  sanitizeForViewer(state: MindMeldState, viewerId: string): SanitizedDuoState {
    const myIdx = state.playerIds.indexOf(viewerId);
    const view: MindMeldView = {
      round: state.round,
      maxRounds: state.maxRounds,
      sparkPrompt: state.sparkPrompt,
      history: state.history,
      submitted: [Boolean(state.pendingWords[0]), Boolean(state.pendingWords[1])],
      // Only show a player's own locked-in word; never reveal opponent's word to anyone early
      myDraftSubmittedWord: myIdx !== -1 ? state.pendingWords[myIdx] : null,
      coOpWin: state.coOpWin,
    };

    const scoreVal = state.coOpWin ? Math.max(1, state.maxRounds - state.round + 1) : 0;
    return {
      status: state.status,
      winnerId: state.coOpWin ? state.playerIds[0] : null,
      coOpWin: state.coOpWin,
      draw: state.status === 'FINISHED' && !state.coOpWin,
      headline: state.headline || undefined,
      scores: [scoreVal, scoreVal],
      view,
    };
  }
}