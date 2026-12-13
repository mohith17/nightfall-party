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
  NightEventNotice,
} from '@nightfall/shared';
import { InternalMafiaState, SYSTEM_PHASE_MS } from './mafiaState.js';
import { dealMafiaRoles } from './roleDealer.js';
import { buildMafiaVoiceMatrix } from './voiceMatrixBuilder.js';
import {
  evaluateWinner,
  resolveDayVotePhase,
  resolveNightPhase,
} from './nightAndVoteResolver.js';

type ExtendedMafiaState = InternalMafiaState & {
  _protectedHostId?: string | null;
  _mohhShieldUsed?: boolean;
  _chaosMutator?: ChaosMutatorId;
};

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
      if (mafiaState.participants[id] && name) {
        mafiaState.participants[id].name = name;
      }
    }
  }

  onPlayerLeave(state: unknown, playerId: string): void {
    if (!state || typeof state !== 'object') return;
    const mafiaState = state as InternalMafiaState;
    const leaver = mafiaState.participants[playerId];
    if (!leaver || leaver.leftGame) return;

    leaver.leftGame = true;
    if (leaver.isAlive) {
      leaver.isAlive = false;
      mafiaState.morningHeadline = `LEFT_GAME:${leaver.id}:${leaver.name}:${leaver.role}`;
      mafiaState.chronicleHistory.push({
        id: `exit-${Date.now()}`,
        label: `R${mafiaState.round} Exit`,
        headline: `${leaver.name} left the match — their secret role was ${leaver.role}!`,
        stampText: `${leaver.role} DEPARTED`,
        tone: 'danger',
      });
    }

    const winner = evaluateWinner(mafiaState);
    if (winner) {
      mafiaState.winner = winner;
      mafiaState.morningHeadline =
        winner === 'TOWN'
          ? `LEFT_WIN:TOWN:${leaver.name}:${leaver.role}`
          : `LEFT_WIN:MAFIA:${leaver.name}:${leaver.role}`;
      mafiaState.phase = 'GAME_OVER';
      mafiaState.phaseEndsAt = null;
    } else {
      this.updateNightProgress(mafiaState);
    }
  }

  hasParticipantLeft(state: unknown, playerId: string): boolean {
    if (!state || typeof state !== 'object') return false;
    return Boolean((state as InternalMafiaState).participants[playerId]?.leftGame);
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
      phaseEndsAt: this.nextDeadline('ROLE_REVEAL', conductorId, debateDurationMs, nightDurationMs),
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
      if (state.phase === 'NIGHT_MAFIA' && actor.role === 'MAFIA') {
        if (playerId in state.mafiaVotes) return state;
        state.mafiaVotes[playerId] = action.targetId;
        this.updateNightProgress(state, { skipped: action.targetId === null });
      } else if (state.phase === 'NIGHT_DOCTOR' && actor.role === 'DOCTOR') {
        if (playerId in state.doctorTargets) return state;
        state.doctorTargets[playerId] = action.targetId;
        this.updateNightProgress(state, {
          skipped: action.targetId === null,
          selfHealed: action.targetId === playerId,
        });
      } else if (state.phase === 'NIGHT_DETECTIVE' && actor.role === 'DETECTIVE') {
        if (playerId in state.detectiveTargets) return state;
        state.detectiveTargets[playerId] = action.targetId;
        this.updateNightProgress(state, { skipped: action.targetId === null });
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

  private makeNotice(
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

  private updateNightProgress(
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
        state.nightEventNotice = this.makeNotice('MAFIA DECISION LOCKED', msg, 'mafia');
        if (!state.conductorId && state.phaseEndsAt) {
          state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 3_000);
        }
      } else if (locked > 0) {
        const msg = `Mafia locked in (${locked}/${mafia.length}) — waiting for teammates...`;
        state.nightStatusAlert = `🔪 ${msg}`;
        state.nightEventNotice = this.makeNotice('MAFIA MOVE', msg, 'mafia');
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
        state.nightEventNotice = this.makeNotice('DOCTOR DECISION LOCKED', msg, 'doctor');
        if (!state.conductorId && state.phaseEndsAt) {
          state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 3_000);
        }
      } else if (locked > 0) {
        const msg = `${actionText} Waiting for the next Doctor (${locked}/${docs.length})...`;
        state.nightStatusAlert = `🩺 ${msg}`;
        state.nightEventNotice = this.makeNotice('DOCTOR MOVE', msg, 'doctor');
      }
    } else if (state.phase === 'NIGHT_DETECTIVE') {
      const dets = alive.filter((p) => p.role === 'DETECTIVE');
      const locked = dets.filter((d) => d.id in state.detectiveTargets).length;
      if (dets.length > 0 && locked >= dets.length) {
        const msg = 'All Detectives locked in their leads — advancing in 3s!';
        state.nightStatusAlert = `🔍 ${msg}`;
        state.nightEventNotice = this.makeNotice('DETECTIVE DECISION LOCKED', msg, 'detective');
        if (!state.conductorId && state.phaseEndsAt) {
          state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 3_000);
        }
      } else if (locked > 0) {
        const msg = `Detective locked in (${locked}/${dets.length}) — waiting for the next Detective...`;
        state.nightStatusAlert = `🔍 ${msg}`;
        state.nightEventNotice = this.makeNotice('DETECTIVE MOVE', msg, 'detective');
      }
    }
  }

  private getNightTimeoutNotice(state: InternalMafiaState): NightEventNotice | null {
    const alive = Object.values(state.participants).filter((p) => p.isAlive);
    if (state.phase === 'NIGHT_MAFIA') {
      const mafia = alive.filter((p) => p.role === 'MAFIA');
      const locked = mafia.filter((m) => m.id in state.mafiaVotes).length;
      if (mafia.length > 0 && locked < mafia.length) {
        return this.makeNotice(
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
        return this.makeNotice(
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
        return this.makeNotice(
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

  private formatEventSummary(raw: string | null): string {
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

  async onTimerExpire(state: InternalMafiaState): Promise<InternalMafiaState> {
    const ext = state as ExtendedMafiaState;
    const protectedId = ext._protectedHostId ?? null;
    const canUseShield = Boolean(
      protectedId && !ext._mohhShieldUsed && state.participants[protectedId]?.isAlive
    );

    if (state.phase === 'NIGHT_DETECTIVE') {
      const detTimeout = this.getNightTimeoutNotice(state);
      const detTimeoutPrefix = detTimeout ? `🔍 ${detTimeout.message} · ` : '';
      state.latestTombstone = null;
      resolveNightPhase(state);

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
        state.nightEventNotice = this.makeNotice(
          'FINAL WORDS',
          `${detTimeoutPrefix}${victim.name} was eliminated and is writing their Last Will (10s)...`,
          'dawn'
        );
        state.phaseEndsAt = this.nextDeadline('LAST_WILL', state.conductorId, state.debateDurationMs, state.nightDurationMs);
        return state;
      }

      state.phase = 'MORNING_REVEAL';
      state.nightStatusAlert = null;
      state.nightEventNotice = this.makeNotice(
        'DAWN REPORT',
        `${detTimeoutPrefix}${this.formatEventSummary(state.morningHeadline)}`,
        'dawn'
      );
      state.phaseEndsAt = this.nextDeadline('MORNING_REVEAL', state.conductorId, state.debateDurationMs, state.nightDurationMs);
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
        state.nightEventNotice = this.makeNotice(
          'FINAL WORDS',
          `${victim.name} was voted out and is writing their Last Will (10s)...`,
          'dawn'
        );
        state.phaseEndsAt = this.nextDeadline('LAST_WILL', state.conductorId, state.debateDurationMs, state.nightDurationMs);
        return state;
      }

      state.round += 1;
      state.phase = 'NIGHT_MAFIA';
      state.conductorChannel = 'MAFIA';
      state.nightStatusAlert = '🔪 Mafia is choosing a target...';
      state.nightEventNotice = this.makeNotice('VOTE VERDICT', this.formatEventSummary(state.morningHeadline), 'dawn');
      state.phaseEndsAt = this.nextDeadline('NIGHT_MAFIA', state.conductorId, state.debateDurationMs, state.nightDurationMs);
      return state;
    }

    if (state.phase === 'LAST_WILL') {
      state.pendingLastWillId = null;
      const targetPhase = state.lastWillReturnPhase;
      if (targetPhase === 'NIGHT_MAFIA') {
        state.round += 1;
        state.phase = 'NIGHT_MAFIA';
        state.conductorChannel = 'MAFIA';
        state.nightStatusAlert = '🔪 Mafia is choosing a target...';
        state.nightEventNotice = null;
        state.phaseEndsAt = this.nextDeadline('NIGHT_MAFIA', state.conductorId, state.debateDurationMs, state.nightDurationMs);
      } else {
        state.phase = 'MORNING_REVEAL';
        state.nightStatusAlert = null;
        state.nightEventNotice = this.makeNotice('DAWN REPORT', this.formatEventSummary(state.morningHeadline), 'dawn');
        state.phaseEndsAt = this.nextDeadline('MORNING_REVEAL', state.conductorId, state.debateDurationMs, state.nightDurationMs);
      }
      return state;
    }

    const timeoutNotice = this.getNightTimeoutNotice(state);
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
    state.phaseEndsAt = this.nextDeadline(
      nextPhase,
      state.conductorId,
      state.debateDurationMs,
      state.nightDurationMs
    );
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
        const sameSecretTeam =
          viewer?.role && viewer.role !== 'CIVILIAN' && p.role === viewer.role;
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

  private nextDeadline(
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
}