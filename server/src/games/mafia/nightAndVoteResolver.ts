import { InternalMafiaState } from './mafiaState.js';

function recordEliminationWill(state: InternalMafiaState, victimId: string): void {
  const victim = state.participants[victimId];
  const will = state.lastWills[victimId]?.trim();
  if (will && victim) {
    state.revealedWills[victimId] = will;
    state.latestTombstone = {
      playerId: victimId,
      playerName: victim.name,
      will,
    };
  } else {
    state.latestTombstone = null;
  }
}

export function resolveNightPhase(state: InternalMafiaState): void {
  const tally = new Map<string, number>();
  Object.values(state.mafiaVotes).forEach((targetId) => {
    if (targetId) tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
  });

  let victimId: string | null = null;
  let maxVotes = 0;
  for (const [id, count] of tally.entries()) {
    if (count > maxVotes) {
      maxVotes = count;
      victimId = id;
    }
  }

  const savedSet = new Set(
    Object.values(state.doctorTargets).filter((id): id is string => Boolean(id))
  );

  if (victimId && state.participants[victimId]) {
    if (savedSet.has(victimId)) {
      state.morningHeadline = 'DOCTOR_SAVED';
      state.latestTombstone = null;
    } else {
      const victim = state.participants[victimId];
      victim.isAlive = false;
      state.morningHeadline = `ELIMINATED:${victim.id}:${victim.name}:${victim.role}`;
      recordEliminationWill(state, victimId);
    }
  } else {
    state.morningHeadline = 'PEACEFUL_NIGHT';
    state.latestTombstone = null;
  }

  // Populate investigation dossiers for EVERY alive Detective who chose a target
  const aliveDetectives = Object.values(state.participants).filter(
    (p) => p.isAlive && p.role === 'DETECTIVE'
  );

  for (const det of aliveDetectives) {
    const targetId = state.detectiveTargets[det.id] ?? null;
    const target = targetId ? state.participants[targetId] : null;
    if (target) {
      const entry = {
        round: state.round,
        targetId: target.id,
        targetName: target.name,
        isMafia: target.role === 'MAFIA',
      };
      state.detectiveReports[det.id] = entry;
      const prevHistory = state.detectiveHistory[det.id] ?? [];
      state.detectiveHistory[det.id] = [...prevHistory, entry];
    } else {
      state.detectiveReports[det.id] = null;
    }
  }

  state.mafiaVotes = {};
  state.doctorTargets = {};
  state.detectiveTargets = {};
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
    const victim = state.participants[topTarget];
    victim.isAlive = false;
    state.morningHeadline = `VOTED_OUT:${victim.id}:${victim.name}:${victim.role}`;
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