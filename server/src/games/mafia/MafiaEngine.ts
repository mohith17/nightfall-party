import { randomInt } from 'node:crypto';
import {
  ChaosMutatorId,
  GamePhaseSnapshot,
  IGameEngine,
  MafiaAction,
  MafiaClientView,
  MafiaPhase,
  MafiaRole,
  MafiaSettings,
} from '@nightfall/shared';
import { InternalMafiaState } from './mafiaState.js';
import { dealMafiaRoles } from './roleDealer.js';
import { buildMafiaVoiceMatrix } from './voiceMatrixBuilder.js';
import {
  evaluateWinner,
  resolveDayVotePhase,
  resolveNightPhase,
} from './nightAndVoteResolver.js';
import {
  ExtendedMafiaState,
  formatMafiaSummary,
  getMafiaTimeoutNotice,
  makeNightNotice,
  nextMafiaDeadline,
  sanitizeMafiaForPlayer,
  updateMafiaNightProgress,
} from './mafiaHelpers.js';

export class MafiaEngine implements IGameEngine<InternalMafiaState, MafiaAction, MafiaSettings> {
  readonly gameId = 'mafia';
  readonly minPlayers = 4;
  readonly maxPlayers = 15;

  syncProtectedHost(state: unknown, hostId: string | null): void {
    if (state && typeof state === 'object') {
      (state as ExtendedMafiaState)._protectedHostId = hostId;
    }
  }

  syncPlayerNames(state: unknown, names: Record<string, string>): void {
    if (!state || typeof state !== 'object') return;
    const mafiaState = state as InternalMafiaState;
    for (const [id, name] of Object.entries(names)) {
      if (mafiaState.participants[id] && name) mafiaState.participants[id].name = name;
    }
  }

  onPlayerLeave(state: InternalMafiaState, playerId: string): void {
    if (!state || typeof state !== 'object' || state.phase === 'GAME_OVER') return;

    // Conductor left mid-match: hand pacing back to System Auto so the game never stalls
    if (playerId === state.conductorId) {
      state.conductorId = null;
      state.phaseEndsAt = nextMafiaDeadline(
        state.phase,
        null,
        state.debateDurationMs,
        state.nightDurationMs
      );
      return;
    }

    const leaver = state.participants[playerId];
    if (!leaver || leaver.leftGame) return;

    leaver.leftGame = true;
    if (leaver.isAlive) {
      leaver.isAlive = false;
      state.morningHeadline = `LEFT_GAME:${leaver.id}:${leaver.name}:${leaver.role}`;
      state.chronicleHistory.push({
        id: `exit-${Date.now()}`,
        label: `R${state.round} Exit`,
        headline: `${leaver.name} left the match — their secret role was ${leaver.role}!`,
        stampText: `${leaver.role} DEPARTED`,
        tone: 'danger',
      });
    }

    // If the leaving player was writing their Last Will, skip the wait right away
    if (state.phase === 'LAST_WILL' && state.pendingLastWillId === playerId) {
      state.pendingLastWillId = null;
      if (state.phaseEndsAt) state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_000);
    }

    const winner = evaluateWinner(state);
    if (winner) {
      state.winner = winner;
      state.morningHeadline =
        winner === 'TOWN'
          ? `LEFT_WIN:TOWN:${leaver.name}:${leaver.role}`
          : `LEFT_WIN:MAFIA:${leaver.name}:${leaver.role}`;
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
    } else {
      updateMafiaNightProgress(state);
    }
  }

  hasParticipantLeft(state: InternalMafiaState, playerId: string): boolean {
    return Boolean(state?.participants?.[playerId]?.leftGame);
  }

  applyChaosMutator(state: unknown, mutator: ChaosMutatorId): void {
    if (!state || typeof state !== 'object') return;
    const ext = state as ExtendedMafiaState;
    ext._chaosMutator = mutator;

    if (mutator === 'JESTER') {
      const civilians = Object.values(ext.participants).filter((p) => p.role === 'CIVILIAN');
      if (civilians.length > 0) {
        const chosen = civilians[randomInt(0, civilians.length)];
        chosen.role = 'JESTER' as unknown as MafiaRole;
      }
    }
  }

  async initGame(
    playerIds: string[],
    conductorId: string | null,
    settings?: MafiaSettings
  ): Promise<InternalMafiaState> {
    const debateDurationMs = (settings?.debateSeconds ?? 90) * 1000;
    const nightDurationMs = (settings?.nightSeconds ?? 25) * 1000;
    const initial: ExtendedMafiaState = {
      round: 1,
      phase: 'ROLE_REVEAL',
      phaseEndsAt: nextMafiaDeadline('ROLE_REVEAL', conductorId, debateDurationMs, nightDurationMs),
      debateDurationMs,
      nightDurationMs,
      conductorId,
      participants: dealMafiaRoles(playerIds, settings),
      mafiaVotes: {},
      doctorTargets: {},
      detectiveTargets: {},
      detectiveReports: {},
      detectiveHistory: {},
      nightStatusAlert: null,
      nightEventNotice: null,
      pendingLastWillId: null,
      lastWillReturnPhase: 'MORNING_REVEAL',
      dayVotes: {},
      debateSkips: {},
      revealedWills: {},
      latestTombstone: null,
      chronicleHistory: [],
      morningHeadline: null,
      winner: null,
      conductorChannel: 'ALL',
      _protectedHostId: null,
      _mohhShieldUsed: false,
      _chaosMutator: 'NONE',
    };
    return initial;
  }

  async handleAction(
    state: InternalMafiaState,
    playerId: string,
    action: MafiaAction
  ): Promise<InternalMafiaState> {
    if (action.type === 'CONDUCTOR_WHISPER' && playerId === state.conductorId) {
      state.conductorChannel = action.channel;
      return state;
    }

    if (action.type === 'SUBMIT_LAST_WILL' && state.phase === 'LAST_WILL') {
      if (playerId !== state.pendingLastWillId) return state;
      const victim = state.participants[playerId];
      const clean = action.text.trim().slice(0, 140);
      if (clean && victim) {
        state.revealedWills[playerId] = clean;
        state.latestTombstone = { playerId, playerName: victim.name, will: clean };
        const lastChronicle = state.chronicleHistory[state.chronicleHistory.length - 1];
        if (lastChronicle) {
          lastChronicle.willText = clean;
          lastChronicle.willAuthor = victim.name;
        }
        state.nightStatusAlert = `✍️ ${victim.name} sealed their Last Will — advancing in 3s...`;
      } else if (victim) {
        state.nightStatusAlert = `✍️ ${victim.name} left no final words — advancing in 3s...`;
      }
      state.pendingLastWillId = null;
      if (!state.conductorId && state.phaseEndsAt) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 3_000);
      }
      return state;
    }

    const actor = state.participants[playerId];
    if (!actor || !actor.isAlive) return state;

    if (action.type === 'NIGHT_TARGET') {
      if (state.phase === 'NIGHT_MAFIA' && actor.role === 'MAFIA' && !(playerId in state.mafiaVotes)) {
        state.mafiaVotes[playerId] = action.targetId;
        updateMafiaNightProgress(state, { skipped: action.targetId === null });
      } else if (state.phase === 'NIGHT_DOCTOR' && actor.role === 'DOCTOR' && !(playerId in state.doctorTargets)) {
        state.doctorTargets[playerId] = action.targetId;
        updateMafiaNightProgress(state, {
          skipped: action.targetId === null,
          selfHealed: action.targetId === playerId,
        });
      } else if (state.phase === 'NIGHT_DETECTIVE' && actor.role === 'DETECTIVE' && !(playerId in state.detectiveTargets)) {
        state.detectiveTargets[playerId] = action.targetId;
        updateMafiaNightProgress(state, { skipped: action.targetId === null });
      }
      return state;
    }

    if (action.type === 'DAY_VOTE' && state.phase === 'DAY_VOTING') {
      state.dayVotes[playerId] = action.targetId;
    } else if (action.type === 'SKIP_DEBATE' && state.phase === 'DAY_DEBATE') {
      state.debateSkips[playerId] = true;
    }

    const alive = Object.values(state.participants).filter((p) => p.isAlive);
    if (!state.conductorId && state.phaseEndsAt) {
      const fastDay =
        (state.phase === 'DAY_DEBATE' &&
          alive.filter((p) => state.debateSkips[p.id]).length > alive.length / 2) ||
        (state.phase === 'DAY_VOTING' && alive.every((p) => p.id in state.dayVotes));
      if (fastDay) state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_500);
    }
    return state;
  }

  async onTimerExpire(state: InternalMafiaState): Promise<InternalMafiaState> {
    const ext = state as ExtendedMafiaState;
    const protectedId = ext._protectedHostId ?? null;
    const canUseShield = Boolean(
      protectedId && !ext._mohhShieldUsed && state.participants[protectedId]?.isAlive
    );

    if (state.phase === 'NIGHT_DETECTIVE') {
      const detTimeout = getMafiaTimeoutNotice(state);
      const detPrefix = detTimeout ? `🔍 ${detTimeout.message} · ` : '';
      state.latestTombstone = null;
      resolveNightPhase(state);

      // One-time host shield (mohh)
      if (canUseShield && protectedId && !state.participants[protectedId]?.isAlive) {
        state.participants[protectedId].isAlive = true;
        ext._mohhShieldUsed = true;
        state.pendingLastWillId = null;
        state.morningHeadline = 'DOCTOR_SAVED';
        const last = state.chronicleHistory[state.chronicleHistory.length - 1];
        if (last) {
          last.headline = 'Mafia attacked last night, but the Doctor saved their target!';
          last.stampText = 'MIRACLE SAVE';
          last.tone = 'safe';
        }
      }

      const winner = evaluateWinner(state);
      if (winner) {
        state.winner = winner;
        state.phase = 'GAME_OVER';
        state.phaseEndsAt = null;
        state.nightEventNotice = null;
        return state;
      }

      if (state.pendingLastWillId && state.participants[state.pendingLastWillId]) {
        const victim = state.participants[state.pendingLastWillId];
        state.lastWillReturnPhase = 'MORNING_REVEAL';
        state.phase = 'LAST_WILL';
        state.nightStatusAlert = `✍️ ${victim.name} was eliminated — 10s to write their Last Will...`;
        state.nightEventNotice = makeNightNotice(
          'FINAL WORDS',
          `${detPrefix}${victim.name} was eliminated and is writing their Last Will (10s)...`,
          'dawn'
        );
        state.phaseEndsAt = nextMafiaDeadline('LAST_WILL', state.conductorId, state.debateDurationMs, state.nightDurationMs);
        return state;
      }

      state.phase = 'MORNING_REVEAL';
      state.nightStatusAlert = null;
      state.nightEventNotice = makeNightNotice('DAWN REPORT', `${detPrefix}${formatMafiaSummary(state.morningHeadline)}`, 'dawn');
      state.phaseEndsAt = nextMafiaDeadline('MORNING_REVEAL', state.conductorId, state.debateDurationMs, state.nightDurationMs);
      return state;
    }

    if (state.phase === 'DAY_VOTING') {
      state.latestTombstone = null;
      const wasAlive = new Set(Object.values(state.participants).filter((p) => p.isAlive).map((p) => p.id));
      const snapshotVotes = { ...state.dayVotes };
      resolveDayVotePhase(state);

      if (canUseShield && protectedId && !state.participants[protectedId]?.isAlive) {
        state.participants[protectedId].isAlive = true;
        ext._mohhShieldUsed = true;
        state.pendingLastWillId = null;
        state.morningHeadline = 'NO_CONSENSUS';
      }

      const eliminated = Object.values(state.participants).filter((p) => wasAlive.has(p.id) && !p.isAlive);
      if (ext._chaosMutator === 'JESTER' && eliminated.some((p) => (p.role as string) === 'JESTER')) {
        state.winner = 'JESTER' as unknown as InternalMafiaState['winner'];
        state.morningHeadline = '🃏 THE JESTER FOOLED YOU ALL! Jester wins instantly!';
        state.phase = 'GAME_OVER';
        state.phaseEndsAt = null;
        state.nightEventNotice = null;
        return state;
      }

      if (ext._chaosMutator === 'KARMA_TRAP') {
        const victim = eliminated.find((p) => p.role === 'CIVILIAN');
        const accuser = victim
          ? Object.entries(snapshotVotes).find(([v, t]) => t === victim.id && state.participants[v]?.isAlive)?.[0]
          : undefined;
        if (accuser) {
          state.participants[accuser].isAlive = false;
          state.morningHeadline = `💣 KARMA TRAP! Innocent Civilian voted out — ${state.participants[accuser].name} (${state.participants[accuser].role}) fell with them!`;
        }
      }

      const winner = evaluateWinner(state);
      if (winner) {
        state.winner = winner;
        state.phase = 'GAME_OVER';
        state.phaseEndsAt = null;
        state.nightEventNotice = null;
        return state;
      }

      if (state.pendingLastWillId && state.participants[state.pendingLastWillId]) {
        const victim = state.participants[state.pendingLastWillId];
        state.lastWillReturnPhase = 'NIGHT_MAFIA';
        state.phase = 'LAST_WILL';
        state.nightStatusAlert = `✍️ ${victim.name} was voted out — 10s to write their Last Will...`;
        state.nightEventNotice = makeNightNotice('FINAL WORDS', `${victim.name} was voted out and is writing their Last Will (10s)...`, 'dawn');
        state.phaseEndsAt = nextMafiaDeadline('LAST_WILL', state.conductorId, state.debateDurationMs, state.nightDurationMs);
        return state;
      }

      state.round += 1;
      state.phase = 'NIGHT_MAFIA';
      state.conductorChannel = 'MAFIA';
      state.nightStatusAlert = '🔪 Mafia is choosing a target...';
      state.nightEventNotice = makeNightNotice('VOTE VERDICT', formatMafiaSummary(state.morningHeadline), 'dawn');
      state.phaseEndsAt = nextMafiaDeadline('NIGHT_MAFIA', state.conductorId, state.debateDurationMs, state.nightDurationMs);
      return state;
    }

    if (state.phase === 'LAST_WILL') {
      state.pendingLastWillId = null;
      if (state.lastWillReturnPhase === 'NIGHT_MAFIA') {
        state.round += 1;
        state.phase = 'NIGHT_MAFIA';
        state.conductorChannel = 'MAFIA';
        state.nightStatusAlert = '🔪 Mafia is choosing a target...';
        state.nightEventNotice = null;
        state.phaseEndsAt = nextMafiaDeadline('NIGHT_MAFIA', state.conductorId, state.debateDurationMs, state.nightDurationMs);
      } else {
        state.phase = 'MORNING_REVEAL';
        state.nightStatusAlert = null;
        state.nightEventNotice = makeNightNotice('DAWN REPORT', formatMafiaSummary(state.morningHeadline), 'dawn');
        state.phaseEndsAt = nextMafiaDeadline('MORNING_REVEAL', state.conductorId, state.debateDurationMs, state.nightDurationMs);
      }
      return state;
    }

    const timeoutNotice = getMafiaTimeoutNotice(state);
    const linearNext: Record<MafiaPhase, MafiaPhase> = {
      ROLE_REVEAL: 'NIGHT_MAFIA',
      NIGHT_MAFIA: 'NIGHT_DOCTOR',
      NIGHT_DOCTOR: 'NIGHT_DETECTIVE',
      NIGHT_DETECTIVE: 'MORNING_REVEAL',
      LAST_WILL: 'MORNING_REVEAL',
      MORNING_REVEAL: 'DAY_DEBATE',
      DAY_DEBATE: 'DAY_VOTING',
      DAY_VOTING: 'NIGHT_MAFIA',
      GAME_OVER: 'GAME_OVER',
    };

    const nextPhase = linearNext[state.phase];
    if (nextPhase === 'DAY_DEBATE') state.debateSkips = {};
    state.nightStatusAlert =
      nextPhase === 'NIGHT_MAFIA'
        ? '🔪 Mafia is choosing a target...'
        : nextPhase === 'NIGHT_DOCTOR'
          ? '🩺 Doctor is choosing who to protect...'
          : nextPhase === 'NIGHT_DETECTIVE'
            ? '🔍 Detective is investigating a suspect...'
            : null;
    state.nightEventNotice = timeoutNotice;
    state.phase = nextPhase;
    state.conductorChannel = nextPhase === 'NIGHT_MAFIA' ? 'MAFIA' : 'ALL';
    state.phaseEndsAt = nextMafiaDeadline(nextPhase, state.conductorId, state.debateDurationMs, state.nightDurationMs);
    return state;
  }

  getPhaseSnapshot(state: InternalMafiaState): GamePhaseSnapshot {
    return {
      phaseName: state.phase,
      endsAt: state.phaseEndsAt,
      conductorMode: state.conductorId ? 'HUMAN' : 'SYSTEM',
      voiceMatrix: buildMafiaVoiceMatrix(state),
      audioCue: `CUE_${state.phase}`,
    };
  }

  sanitizeForPlayer(state: InternalMafiaState, viewerId: string): MafiaClientView {
    return sanitizeMafiaForPlayer(state, viewerId);
  }
}