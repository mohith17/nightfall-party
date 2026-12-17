import {
  ChaosMutatorId,
  MafiaClientView,
  MafiaPhase,
  NightEventNotice,
} from '@nightfall/shared';
import { InternalMafiaState, SYSTEM_PHASE_MS } from './mafiaState.js';

export type ExtendedMafiaState = InternalMafiaState & {
  _protectedHostId?: string | null;
  _mohhShieldUsed?: boolean;
  _chaosMutator?: ChaosMutatorId;
};

export function makeNightNotice(
  title: string,
  message: string,
  tone: NightEventNotice['tone']
): NightEventNotice {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    message,
    tone,
  };
}

export function nextMafiaDeadline(
  phase: MafiaPhase,
  conductorId: string | null,
  debateDurationMs: number,
  nightDurationMs: number
): number | null {
  if (conductorId) return null;
  if (phase === 'DAY_DEBATE') return Date.now() + debateDurationMs;
  if (phase === 'NIGHT_MAFIA' || phase === 'NIGHT_DOCTOR' || phase === 'NIGHT_DETECTIVE') {
    return Date.now() + nightDurationMs;
  }
  const duration = SYSTEM_PHASE_MS[phase];
  return duration ? Date.now() + duration : null;
}

export function formatMafiaSummary(raw: string | null): string {
  if (!raw) return 'Dawn breaks over the town.';
  if (raw === 'DOCTOR_SAVED') return 'Mafia attacked last night, but the Doctor saved their target!';
  if (raw === 'PEACEFUL_NIGHT') return 'Mafia held their fire last night — nobody was eliminated.';
  if (raw === 'NO_CONSENSUS') return 'The town could not agree on a vote — nobody was eliminated.';
  if (raw.startsWith('ELIMINATED:')) {
    const [, , name, role] = raw.split(':');
    return `${name} was eliminated during the night — they were a ${role}!`;
  }
  if (raw.startsWith('VOTED_OUT:')) {
    const [, , name, role] = raw.split(':');
    return `${name} was voted out by the town — they were a ${role}!`;
  }
  return raw;
}

// Fast-forwards the night timer to 3s as soon as every living member of the active role locks in
export function updateMafiaNightProgress(
  state: InternalMafiaState,
  opts: { skipped?: boolean; selfHealed?: boolean } = {}
): void {
  const alive = Object.values(state.participants).filter((p) => p.isAlive);

  if (state.phase === 'NIGHT_MAFIA') {
    const mafia = alive.filter((p) => p.role === 'MAFIA');
    const locked = mafia.filter((m) => m.id in state.mafiaVotes).length;
    if (mafia.length > 0 && locked >= mafia.length) {
      const msg = opts.skipped
        ? 'All Mafia locked in (held fire) — advancing in 3s!'
        : 'All Mafia locked in their target — advancing in 3s!';
      state.nightStatusAlert = `🔪 ${msg}`;
      state.nightEventNotice = makeNightNotice('MAFIA DECISION LOCKED', msg, 'mafia');
      if (!state.conductorId && state.phaseEndsAt) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 3_000);
      }
    } else if (locked > 0) {
      const msg = `Mafia locked in (${locked}/${mafia.length}) — waiting for teammates...`;
      state.nightStatusAlert = `🔪 ${msg}`;
      state.nightEventNotice = makeNightNotice('MAFIA MOVE', msg, 'mafia');
    }
  } else if (state.phase === 'NIGHT_DOCTOR') {
    const docs = alive.filter((p) => p.role === 'DOCTOR');
    const locked = docs.filter((d) => d.id in state.doctorTargets).length;
    const actionText = opts.selfHealed
      ? 'A Doctor chose to save themselves!'
      : opts.skipped
        ? 'A Doctor skipped their save!'
        : 'A Doctor locked in a protection!';
    if (docs.length > 0 && locked >= docs.length) {
      const msg = `${actionText} All Doctors chose — advancing in 3s!`;
      state.nightStatusAlert = `🩺 ${msg}`;
      state.nightEventNotice = makeNightNotice('DOCTOR DECISION LOCKED', msg, 'doctor');
      if (!state.conductorId && state.phaseEndsAt) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 3_000);
      }
    } else if (locked > 0) {
      const msg = `${actionText} Waiting for the next Doctor (${locked}/${docs.length})...`;
      state.nightStatusAlert = `🩺 ${msg}`;
      state.nightEventNotice = makeNightNotice('DOCTOR MOVE', msg, 'doctor');
    }
  } else if (state.phase === 'NIGHT_DETECTIVE') {
    const dets = alive.filter((p) => p.role === 'DETECTIVE');
    const locked = dets.filter((d) => d.id in state.detectiveTargets).length;
    if (dets.length > 0 && locked >= dets.length) {
      const msg = 'All Detectives locked in their leads — advancing in 3s!';
      state.nightStatusAlert = `🔍 ${msg}`;
      state.nightEventNotice = makeNightNotice('DETECTIVE DECISION LOCKED', msg, 'detective');
      if (!state.conductorId && state.phaseEndsAt) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 3_000);
      }
    } else if (locked > 0) {
      const msg = `Detective locked in (${locked}/${dets.length}) — waiting for the next Detective...`;
      state.nightStatusAlert = `🔍 ${msg}`;
      state.nightEventNotice = makeNightNotice('DETECTIVE MOVE', msg, 'detective');
    }
  }
}

export function getMafiaTimeoutNotice(state: InternalMafiaState): NightEventNotice | null {
  const alive = Object.values(state.participants).filter((p) => p.isAlive);
  if (state.phase === 'NIGHT_MAFIA') {
    const mafia = alive.filter((p) => p.role === 'MAFIA');
    const locked = mafia.filter((m) => m.id in state.mafiaVotes).length;
    if (mafia.length > 0 && locked < mafia.length) {
      return makeNightNotice(
        'MAFIA TIMED OUT',
        locked === 0
          ? 'Mafia did not choose anyone tonight — holding fire!'
          : `Time expired before all Mafia chose (${locked}/${mafia.length})!`,
        'mafia'
      );
    }
  } else if (state.phase === 'NIGHT_DOCTOR') {
    const docs = alive.filter((p) => p.role === 'DOCTOR');
    const locked = docs.filter((d) => d.id in state.doctorTargets).length;
    if (docs.length > 0 && locked < docs.length) {
      return makeNightNotice(
        'DOCTOR TIMED OUT',
        locked === 0
          ? 'Doctor did not choose anyone to protect tonight!'
          : `Time expired before all Doctors chose (${locked}/${docs.length})!`,
        'doctor'
      );
    }
  } else if (state.phase === 'NIGHT_DETECTIVE') {
    const dets = alive.filter((p) => p.role === 'DETECTIVE');
    const locked = dets.filter((d) => d.id in state.detectiveTargets).length;
    if (dets.length > 0 && locked < dets.length) {
      return makeNightNotice(
        'DETECTIVE TIMED OUT',
        locked === 0
          ? 'Detective did not investigate anyone tonight!'
          : `Time expired before all Detectives chose (${locked}/${dets.length})!`,
        'detective'
      );
    }
  }
  return null;
}

export function sanitizeMafiaForPlayer(
  state: InternalMafiaState,
  viewerId: string
): MafiaClientView {
  const viewer = state.participants[viewerId];
  const isConductor = viewerId === state.conductorId;
  const revealAll = isConductor || state.phase === 'GAME_OVER';
  const aliveList = Object.values(state.participants).filter((p) => p.isAlive);

  const voteCounts: Record<string, number> = {};
  Object.values(state.dayVotes).forEach((t) => {
    if (t) voteCounts[t] = (voteCounts[t] ?? 0) + 1;
  });

  const hasLockedNightAction =
    state.phase === 'NIGHT_MAFIA'
      ? viewerId in state.mafiaVotes
      : state.phase === 'NIGHT_DOCTOR'
        ? viewerId in state.doctorTargets
        : state.phase === 'NIGHT_DETECTIVE'
          ? viewerId in state.detectiveTargets
          : false;

  const pendingVictim = state.pendingLastWillId ? state.participants[state.pendingLastWillId] : null;

  return {
    phase: state.phase,
    round: state.round,
    myRole: isConductor ? 'CONDUCTOR' : (viewer?.role ?? 'CIVILIAN'),
    isAlive: isConductor ? true : (viewer?.isAlive ?? false),
    players: Object.values(state.participants).map((p) => {
      const sameSecretTeam = viewer?.role && viewer.role !== 'CIVILIAN' && p.role === viewer.role;
      const canSeeRole = revealAll || p.id === viewerId || p.leftGame || Boolean(sameSecretTeam);
      return {
        id: p.id,
        name: p.name,
        isAlive: p.isAlive,
        leftGame: p.leftGame,
        role: canSeeRole ? p.role : 'UNKNOWN',
        votesReceived: voteCounts[p.id] ?? 0,
        hasVoted: p.id in state.dayVotes,
        revealedWill: !p.isAlive ? (state.revealedWills[p.id] ?? null) : null,
      };
    }),
    selectedTargetId:
      state.phase === 'NIGHT_MAFIA'
        ? (state.mafiaVotes[viewerId] ?? null)
        : state.phase === 'NIGHT_DOCTOR'
          ? (state.doctorTargets[viewerId] ?? null)
          : state.phase === 'NIGHT_DETECTIVE'
            ? (state.detectiveTargets[viewerId] ?? null)
            : (state.dayVotes[viewerId] ?? null),
    hasLockedNightAction,
    nightStatusAlert: state.nightStatusAlert,
    nightEventNotice: state.nightEventNotice,
    pendingLastWillPlayerId: pendingVictim?.id ?? null,
    pendingLastWillPlayerName: pendingVictim?.name ?? null,
    hasVotedToday: viewerId in state.dayVotes,
    debateSkipCount: aliveList.filter((p) => state.debateSkips[p.id]).length,
    aliveCount: aliveList.length,
    hasSkippedDebate: Boolean(state.debateSkips[viewerId]),
    latestTombstone: state.latestTombstone,
    chronicleHistory: state.chronicleHistory,
    detectiveReport: state.detectiveReports[viewerId] ?? null,
    detectiveHistory: state.detectiveHistory[viewerId] ?? [],
    morningHeadline: state.morningHeadline,
    winner: state.winner,
    conductorChannel: state.conductorChannel,
  };
}