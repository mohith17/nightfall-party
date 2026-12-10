import { InternalMafiaState } from './mafiaState.js';

function recordEliminationWill(state: InternalMafiaState, victimId: string): void {
  const will = state.lastWills[victimId]?.trim();
  if (will) {
    state.revealedWills[victimId] = will;
    state.latestTombstone = { playerId: victimId, will };
  } else {
    state.latestTombstone = null;
  }
}

export function resolveNightPhase(state: InternalMafiaState): void {
  const tally = new Map<string, number>();
  Object.values(state.mafiaVotes).forEach((targetId) => {
    tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
  });

  let victimId: string | null = null;
  let maxVotes = 0;
  for (const [id, count] of tally.entries()) {
    if (count > maxVotes) {
      maxVotes = count;
      victimId = id;
    }
  }

  if (victimId && victimId !== state.doctorTarget && state.participants[victimId]) {
    state.participants[victimId].isAlive = false;
    state.morningHeadline = `ELIMINATED:${victimId}`;
    recordEliminationWill(state, victimId);
  } else {
    state.morningHeadline = 'PEACEFUL_NIGHT';
    state.latestTombstone = null;
  }

  const detective = Object.values(state.participants).find((p) => p.isAlive && p.role === 'DETECTIVE');
  if (detective && state.detectiveTarget && state.participants[state.detectiveTarget]) {
    state.detectiveReports[detective.id] = {
      targetId: state.detectiveTarget,
      isMafia: state.participants[state.detectiveTarget].role === 'MAFIA',
    };
  }

  state.mafiaVotes = {};
  state.doctorTarget = null;
  state.detectiveTarget = null;
}

export function resolveDayVotePhase(state: InternalMafiaState): void {
  const tally = new Map<string | null, number>();
  Object.values(state.dayVotes).forEach((targetId) => {
    tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
  });

  let topTarget: string | null = null;
  let topCount = 0;
  let isTie = false;

  for (const [target, count] of tally.entries()) {
    if (count > topCount) {
      topCount = count;
      topTarget = target;
      isTie = false;
    } else if (count === topCount) {
      isTie = true;
    }
  }

  if (!isTie && topTarget && state.participants[topTarget]) {
    state.participants[topTarget].isAlive = false;
    state.morningHeadline = `VOTED_OUT:${topTarget}`;
    recordEliminationWill(state, topTarget);
  } else {
    state.morningHeadline = 'NO_CONSENSUS';
    state.latestTombstone = null;
  }

  state.dayVotes = {};
}

export function evaluateWinner(state: InternalMafiaState): 'TOWN' | 'MAFIA' | null {
  const alive = Object.values(state.participants).filter((p) => p.isAlive);
  const mafiaAlive = alive.filter((p) => p.role === 'MAFIA').length;
  const townAlive = alive.length - mafiaAlive;

  if (mafiaAlive === 0) return 'TOWN';
  if (mafiaAlive >= townAlive) return 'MAFIA';
  return null;
}