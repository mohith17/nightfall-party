import { randomInt } from 'node:crypto';
import { FuseRushHistoryEntry, FuseRushView, Player } from '@nightfall/shared';
import { IDuoGameEngine, SanitizedDuoState } from './IDuoGameEngine.js';

interface FuseRushState {
  playerIds: [string, string];
  playerNames: [string, string];
  hearts: [number, number];
  maxHearts: number;
  holderIndex: 0 | 1;
  prompt: string;
  turnDurationMs: number;
  turnDeadline: number;
  turnCount: number;
  usedWords: Set<string>;
  history: FuseRushHistoryEntry[];
  lastEvent: string;
  lastError: string | null;
  status: 'PLAYING' | 'FINISHED';
  winnerId: string | null;
  headline: string;
}

const PROMPTS = [
  'CH', 'AR', 'IN', 'ST', 'OR', 'AN', 'ER', 'ON', 'AL', 'TE',
  'RO', 'MA', 'PA', 'LA', 'RA', 'KA', 'TI', 'RE', 'EN', 'AT',
  'SH', 'TH', 'TR', 'PL', 'CR', 'BR', 'GR', 'SP', 'BL', 'CL',
  'ING', 'ION', 'EST', 'ENT', 'AND', 'OUT', 'TER', 'VER', 'MAN', 'DAY',
];

function pickPrompt(prev?: string): string {
  for (let i = 0; i < 6; i++) {
    const p = PROMPTS[randomInt(0, PROMPTS.length)];
    if (p !== prev) return p;
  }
  return PROMPTS[0];
}

export class FuseRushEngine implements IDuoGameEngine<FuseRushState> {
  readonly gameId = 'fuse-rush' as const;
  readonly title = 'Fuse Rush';

  initMatch(players: [Player, Player]): FuseRushState {
    const startDuration = 12_000;
    return {
      playerIds: [players[0].id, players[1].id],
      playerNames: [players[0].name, players[1].name],
      hearts: [3, 3],
      maxHearts: 3,
      holderIndex: 0,
      prompt: pickPrompt(),
      turnDurationMs: startDuration,
      turnDeadline: Date.now() + startDuration,
      turnCount: 1,
      usedWords: new Set(),
      history: [],
      lastEvent: `💣 Bomb lit! ${players[0].name} goes first!`,
      lastError: null,
      status: 'PLAYING',
      winnerId: null,
      headline: '',
    };
  }

  handleAction(state: FuseRushState, playerId: string, rawAction: unknown): boolean {
    if (state.status !== 'PLAYING') return false;
    const seatIdx = state.playerIds.indexOf(playerId);
    if (seatIdx !== state.holderIndex) return false;

    const action = rawAction as { type?: string; word?: string } | null;
    if (action?.type !== 'SUBMIT_WORD') return false;

    const clean = (action.word ?? '').trim().toLowerCase();
    if (!/^[a-z]{3,24}$/.test(clean)) {
      state.lastError = 'Letters only (3–24 characters, no spaces)!';
      return true;
    }
    if (!clean.includes(state.prompt.toLowerCase())) {
      state.lastError = `Word must contain "${state.prompt}"!`;
      return true;
    }
    if (clean.length <= state.prompt.length) {
      state.lastError = `Type a full word longer than "${state.prompt}"!`;
      return true;
    }
    if (!/[aeiouy]/.test(clean) || /(.)\1{3,}/.test(clean)) {
      state.lastError = 'Nice try — type a real word, not keyboard mash!';
      return true;
    }
    if (state.usedWords.has(clean)) {
      state.lastError = `"${clean.toUpperCase()}" was already used!`;
      return true;
    }

    // Valid pass! Toss the ticking bomb to opponent & speed up the fuse
    state.usedWords.add(clean);
    state.history.push({
      playerName: state.playerNames[seatIdx],
      word: clean.toUpperCase(),
      prompt: state.prompt,
    });
    if (state.history.length > 10) state.history.shift();

    state.lastError = null;
    state.lastEvent = `🔥 ${state.playerNames[seatIdx]} defused with "${clean.toUpperCase()}"!`;
    state.holderIndex = seatIdx === 0 ? 1 : 0;
    state.turnCount += 1;
    state.prompt = pickPrompt(state.prompt);
    state.turnDurationMs = Math.max(4_500, state.turnDurationMs - 450);
    state.turnDeadline = Date.now() + state.turnDurationMs;
    return true;
  }

  getNextTimeoutMs(state: FuseRushState): number | null {
    if (state.status !== 'PLAYING') return null;
    return Math.max(50, state.turnDeadline - Date.now());
  }

  handleTimeout(state: FuseRushState): boolean {
    if (state.status !== 'PLAYING') return false;
    if (Date.now() < state.turnDeadline - 40) return false;

    const victim = state.holderIndex;
    const survivor: 0 | 1 = victim === 0 ? 1 : 0;
    state.hearts[victim] = Math.max(0, state.hearts[victim] - 1);
    state.lastError = null;

    if (state.hearts[victim] <= 0) {
      state.status = 'FINISHED';
      state.winnerId = state.playerIds[survivor];
      state.lastEvent = `💥 KABOOM! ${state.playerNames[victim]} ran out of hearts!`;
      state.headline = `💣 ${state.playerNames[survivor]} survived Fuse Rush (${state.turnCount} turns)!`;
      return true;
    }

    // Victim survived with remaining hearts — slight fuse breather & hand bomb to survivor
    state.lastEvent = `💥 BOOM! ${state.playerNames[victim]} lost a heart (${state.hearts[victim]} left)!`;
    state.holderIndex = survivor;
    state.prompt = pickPrompt(state.prompt);
    state.turnDurationMs = Math.min(11_000, Math.max(7_000, state.turnDurationMs + 1_200));
    state.turnDeadline = Date.now() + state.turnDurationMs;
    return true;
  }

  sanitizeForViewer(state: FuseRushState): SanitizedDuoState {
    const view: FuseRushView = {
      prompt: state.prompt,
      holderIndex: state.holderIndex,
      hearts: [state.hearts[0], state.hearts[1]],
      maxHearts: state.maxHearts,
      turnDeadline: state.turnDeadline,
      turnDurationMs: state.turnDurationMs,
      turnCount: state.turnCount,
      history: state.history,
      lastEvent: state.lastEvent,
      lastError: state.lastError,
    };

    return {
      status: state.status,
      winnerId: state.winnerId,
      headline: state.headline || undefined,
      scores: [state.hearts[0], state.hearts[1]],
      view,
    };
  }
}