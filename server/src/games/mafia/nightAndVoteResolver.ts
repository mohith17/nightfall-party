import { InternalMafiaState } from './mafiaState.js';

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

  state.pendingLastWillId = null;

  if (victimId && state.participants[victimId]) {
    if (savedSet.has(victimId)) {
      state.morningHeadline = 'DOCTOR_SAVED';
      state.chronicleHistory.push({
        id: `night-${state.round}-${Date.now()}`,
        label: `Night ${state.round}`,
        headline: 'Mafia attacked last night, but the Doctor saved their target!',
        stampText: 'MIRACLE SAVE',
        tone: 'safe',
      });
    } else {
      const victim = state.participants[victimId];
      victim.isAlive = false;
      state.pendingLastWillId = victim.id;
      state.morningHeadline = `ELIMINATED:${victim.id}:${victim.name}:${victim.role}`;
      state.chronicleHistory.push({
        id: `night-${state.round}-${Date.now()}`,
        label: `Night ${state.round}`,
        headline: `${victim.name} was eliminated during the night — they were a ${victim.role}!`,
        stampText: `${victim.role} ELIMINATED`,
        tone: 'danger',
      });
    }
  } else {
    state.morningHeadline = 'PEACEFUL_NIGHT';
    state.chronicleHistory.push({
      id: `night-${state.round}-${Date.now()}`,
      label: `Night ${state.round}`,
      headline: 'Dawn breaks — Mafia held their fire last night. Nobody was eliminated.',
      stampText: 'PEACEFUL NIGHT',
      tone: 'safe',
    });
  }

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
      state.detectiveHistory[det.id] = [...(state.detectiveHistory[det.id] ?? []), entry];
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

  state.pendingLastWillId = null;

  if (!isTie && topTarget && state.participants[topTarget]) {
    const victim = state.participants[topTarget];
    victim.isAlive = false;
    state.pendingLastWillId = victim.id;
    state.morningHeadline = `VOTED_OUT:${victim.id}:${victim.name}:${victim.role}`;
    state.chronicleHistory.push({
      id: `day-${state.round}-${Date.now()}`,
      label: `Day ${state.round}`,
      headline: `${victim.name} was voted out by the town — they were a ${victim.role}!`,
      stampText: `${victim.role} EXILED`,
      tone: 'danger',
    });
  } else {
    state.morningHeadline = 'NO_CONSENSUS';
    state.chronicleHistory.push({
      id: `day-${state.round}-${Date.now()}`,
      label: `Day ${state.round}`,
      headline: 'The town could not agree on a vote — nobody was eliminated.',
      stampText: 'NO CONSENSUS',
      tone: 'neutral',
    });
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