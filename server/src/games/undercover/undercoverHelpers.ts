import { randomInt } from 'node:crypto';
import {
  UndercoverPhase,
  UndercoverRole,
  UndercoverWinner,
  VoicePermissions,
} from '@nightfall/shared';

export interface UndercoverParticipant {
  id: string;
  role: UndercoverRole;
  word: string | null;
  isAlive: boolean;
  leftGame: boolean;
}

export interface InternalUndercoverState {
  round: number;
  phase: UndercoverPhase;
  phaseEndsAt: number | null;
  conductorId: string | null;
  civilianWord: string;
  undercoverWord: string;
  participants: Record<string, UndercoverParticipant>;
  turnOrder: string[];
  turnIndex: number;
  votes: Record<string, string>;
  discussionSkips: Record<string, boolean>;
  headline: string | null;
  eliminatedPlayerId: string | null;
  eliminatedRole: UndercoverRole | null;
  mrWhitePlayerId: string | null;
  mrWhiteLastGuess: string | null;
  winner: UndercoverWinner;
}

export const UNDERCOVER_PHASE_MS: Record<UndercoverPhase, number | null> = {
  WORD_REVEAL: 10_000,
  CLUE_ROUND: 18_000,
  DISCUSSION: 65_000,
  VOTING: 30_000,
  MR_WHITE_GUESS: 20_000,
  ELIMINATION_REVEAL: 6_000,
  GAME_OVER: null,
};

export function shuffleList<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function normalizeWord(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function nextUndercoverDeadline(
  phase: UndercoverPhase,
  conductorId: string | null
): number | null {
  if (conductorId) return null;
  const ms = UNDERCOVER_PHASE_MS[phase];
  return ms ? Date.now() + ms : null;
}

export function evaluateUndercoverWinner(state: InternalUndercoverState): UndercoverWinner {
  const alive = Object.values(state.participants).filter((p) => p.isAlive);
  const aliveCivilians = alive.filter((p) => p.role === 'CIVILIAN').length;
  const aliveUndercover = alive.filter((p) => p.role === 'UNDERCOVER').length;
  const aliveMrWhite = alive.filter((p) => p.role === 'MR_WHITE').length;

  if (aliveUndercover === 0 && aliveMrWhite === 0) return 'CIVILIANS';
  if (aliveUndercover + aliveMrWhite >= aliveCivilians) return 'UNDERCOVER';
  return null;
}

export function buildUndercoverVoiceMatrix(
  state: InternalUndercoverState,
  activeSpeakerId: string | null
): Record<string, VoicePermissions> {
  const allIds = Object.keys(state.participants);
  if (state.conductorId) allIds.push(state.conductorId);

  const aliveIds = Object.values(state.participants).filter((p) => p.isAlive).map((p) => p.id);
  if (state.conductorId) aliveIds.push(state.conductorId);

  const deadIds = Object.values(state.participants).filter((p) => !p.isAlive).map((p) => p.id);
  const matrix: Record<string, VoicePermissions> = {};

  for (const id of allIds) {
    const isConductor = id === state.conductorId;
    const participant = state.participants[id];
    const isGhost = !isConductor && Boolean(participant && !participant.isAlive);

    if (isGhost) {
      matrix[id] = {
        canSpeakTo: deadIds.filter((d) => d !== id),
        canHearFrom: Array.from(new Set([...aliveIds, ...deadIds.filter((d) => d !== id)])),
        isGhostChannel: true,
      };
      continue;
    }

    if (state.phase === 'WORD_REVEAL') {
      matrix[id] = {
        canSpeakTo: isConductor ? aliveIds.filter((a) => a !== id) : [],
        canHearFrom: aliveIds.filter((a) => a !== id),
        isGhostChannel: false,
      };
    } else if (state.phase === 'CLUE_ROUND' && activeSpeakerId) {
      const canTalk = isConductor || id === activeSpeakerId;
      matrix[id] = {
        canSpeakTo: canTalk ? aliveIds.filter((a) => a !== id) : [],
        canHearFrom: aliveIds.filter((a) => a !== id),
        isGhostChannel: false,
      };
    } else {
      matrix[id] = {
        canSpeakTo: aliveIds.filter((a) => a !== id),
        canHearFrom: aliveIds.filter((a) => a !== id),
        isGhostChannel: false,
      };
    }
  }
  return matrix;
}