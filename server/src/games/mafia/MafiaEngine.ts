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
    if (!state || typeof state !== 'object') return;
    (state as ExtendedMafiaState)._protectedHostId = hostId;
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
    const initial: ExtendedMafiaState = {
      round: 1,
      phase: 'ROLE_REVEAL',
      phaseEndsAt: this.nextDeadline('ROLE_REVEAL', conductorId, debateDurationMs),
      debateDurationMs,
      conductorId,
      participants: dealMafiaRoles(playerIds, settings),
      mafiaVotes: {},
      doctorTarget: null,
      detectiveTarget: null,
      detectiveReports: {},
      dayVotes: {},
      debateSkips: {},
      lastWills: {},
      revealedWills: {},
      latestTombstone: null,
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

    const actor = state.participants[playerId];
    if (!actor || !actor.isAlive) return state;

    if (action.type === 'SET_LAST_WILL') {
      state.lastWills[playerId] = action.text.trim().slice(0, 140);
      return state;
    }

    if (action.type === 'NIGHT_TARGET') {
      if (state.phase === 'NIGHT_MAFIA' && actor.role === 'MAFIA') {
        state.mafiaVotes[playerId] = action.targetId;
      } else if (state.phase === 'NIGHT_DOCTOR' && actor.role === 'DOCTOR') {
        state.doctorTarget = action.targetId;
      } else if (state.phase === 'NIGHT_DETECTIVE' && actor.role === 'DETECTIVE') {
        state.detectiveTarget = action.targetId;
      }
    }

    if (action.type === 'DAY_VOTE' && state.phase === 'DAY_VOTING') {
      state.dayVotes[playerId] = action.targetId;
    }

    if (action.type === 'SKIP_DEBATE' && state.phase === 'DAY_DEBATE') {
      state.debateSkips[playerId] = true;
    }

    this.checkFastForward(state);
    return state;
  }

  private checkFastForward(state: InternalMafiaState): void {
    if (state.conductorId || !state.phaseEndsAt) return;
    const alive = Object.values(state.participants).filter((p) => p.isAlive);
    let everyoneReady = false;

    if (state.phase === 'NIGHT_MAFIA') {
      const aliveMafia = alive.filter((p) => p.role === 'MAFIA');
      everyoneReady = aliveMafia.length > 0 && aliveMafia.every((m) => Boolean(state.mafiaVotes[m.id]));
    } else if (state.phase === 'NIGHT_DOCTOR') {
      const hasDoctor = alive.some((p) => p.role === 'DOCTOR');
      everyoneReady = hasDoctor && state.doctorTarget !== null;
    } else if (state.phase === 'NIGHT_DETECTIVE') {
      const hasDetective = alive.some((p) => p.role === 'DETECTIVE');
      everyoneReady = hasDetective && state.detectiveTarget !== null;
    } else if (state.phase === 'DAY_DEBATE') {
      const skipCount = alive.filter((p) => state.debateSkips[p.id]).length;
      everyoneReady = skipCount > alive.length / 2;
    } else if (state.phase === 'DAY_VOTING') {
      everyoneReady = alive.length > 0 && alive.every((p) => p.id in state.dayVotes);
    }

    if (everyoneReady) {
      state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
    }
  }

  async onTimerExpire(state: InternalMafiaState): Promise<InternalMafiaState> {
    const ext = state as ExtendedMafiaState;
    const order: MafiaPhase[] = [
      'ROLE_REVEAL',
      'NIGHT_MAFIA',
      'NIGHT_DOCTOR',
      'NIGHT_DETECTIVE',
      'MORNING_REVEAL',
      'DAY_DEBATE',
      'DAY_VOTING',
    ];

    const protectedId = ext._protectedHostId ?? null;
    const canUseShield = Boolean(
      protectedId &&
        !ext._mohhShieldUsed &&
        state.participants[protectedId]?.isAlive
    );

    if (state.phase === 'NIGHT_DETECTIVE') {
      resolveNightPhase(state);
      if (canUseShield && protectedId && !state.participants[protectedId]?.isAlive) {
        state.participants[protectedId].isAlive = true;
        ext._mohhShieldUsed = true;
        delete state.revealedWills[protectedId];
        state.latestTombstone = null;
        state.morningHeadline = 'A mysterious aura blocked a fatal strike last night—everyone survived!';
      }
    }

    if (state.phase === 'DAY_VOTING') {
      const wasAlive = new Set(
        Object.values(state.participants)
          .filter((p) => p.isAlive)
          .map((p) => p.id)
      );
      const snapshotVotes = { ...state.dayVotes };

      resolveDayVotePhase(state);

      // Restore mohh host shield if voted out
      if (canUseShield && protectedId && !state.participants[protectedId]?.isAlive) {
        state.participants[protectedId].isAlive = true;
        ext._mohhShieldUsed = true;
        delete state.revealedWills[protectedId];
        state.latestTombstone = null;
        state.morningHeadline = 'Plot armor activated! The execution failed—nobody was voted out!';
      }

      const newlyEliminated = Object.values(state.participants).filter(
        (p) => wasAlive.has(p.id) && !p.isAlive
      );

      // 1. Secret Jester Win Check
      if (ext._chaosMutator === 'JESTER') {
        const votedOutJester = newlyEliminated.find(
          (p) => (p.role as unknown as string) === 'JESTER'
        );
        if (votedOutJester) {
          state.winner = 'JESTER' as unknown as InternalMafiaState['winner'];
          state.morningHeadline = '🃏 THE JESTER FOOLED YOU ALL! Jester wins instantly!';
          state.phase = 'GAME_OVER';
          state.phaseEndsAt = null;
          return state;
        }
      }

      // 2. Karma Trap Check (Eliminating an innocent Civilian punishes their #1 accuser)
      if (ext._chaosMutator === 'KARMA_TRAP') {
        const innocentVictim = newlyEliminated.find((p) => p.role === 'CIVILIAN');
        if (innocentVictim) {
          const firstAccuserEntry = Object.entries(snapshotVotes).find(
            ([voterId, targetId]) =>
              targetId === innocentVictim.id && state.participants[voterId]?.isAlive
          );
          if (firstAccuserEntry) {
            const [accuserId] = firstAccuserEntry;
            state.participants[accuserId].isAlive = false;
            if (state.lastWills[accuserId]) {
              state.revealedWills[accuserId] = state.lastWills[accuserId];
            }
            state.morningHeadline =
              '💣 KARMA TRAP! Town voted out an innocent Civilian—and their #1 accuser was eliminated too!';
          }
        }
      }
    }

    const winner = evaluateWinner(state);
    if (winner) {
      state.winner = winner;
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
      return state;
    }

    const nextIdx = (order.indexOf(state.phase) + 1) % order.length;
    const nextPhase = nextIdx === 0 ? 'NIGHT_MAFIA' : order[nextIdx];
    if (nextPhase === 'NIGHT_MAFIA' && state.phase === 'DAY_VOTING') state.round += 1;
    if (nextPhase === 'DAY_DEBATE') state.debateSkips = {};

    state.phase = nextPhase;
    state.conductorChannel = nextPhase === 'NIGHT_MAFIA' ? 'MAFIA' : 'ALL';
    state.phaseEndsAt = this.nextDeadline(nextPhase, state.conductorId, state.debateDurationMs);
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

    return {
      phase: state.phase,
      round: state.round,
      myRole: isConductor ? 'CONDUCTOR' : (viewer?.role ?? 'CIVILIAN'),
      isAlive: isConductor ? true : (viewer?.isAlive ?? false),
      players: Object.values(state.participants).map((p) => {
        const canSeeRole =
          revealAll || p.id === viewerId || (viewer?.role === 'MAFIA' && p.role === 'MAFIA');
        return {
          id: p.id,
          isAlive: p.isAlive,
          role: canSeeRole ? p.role : 'UNKNOWN',
          votesReceived: voteCounts[p.id] ?? 0,
          hasVoted: p.id in state.dayVotes,
          revealedWill: !p.isAlive ? (state.revealedWills[p.id] ?? null) : null,
        };
      }),
      selectedTargetId:
        state.phase === 'NIGHT_MAFIA'
          ? (state.mafiaVotes[viewerId] ?? null)
          : state.phase === 'NIGHT_DOCTOR' && viewer?.role === 'DOCTOR'
            ? state.doctorTarget
            : state.phase === 'NIGHT_DETECTIVE' && viewer?.role === 'DETECTIVE'
              ? state.detectiveTarget
              : (state.dayVotes[viewerId] ?? null),
      hasVotedToday: viewerId in state.dayVotes,
      debateSkipCount: aliveList.filter((p) => state.debateSkips[p.id]).length,
      aliveCount: aliveList.length,
      hasSkippedDebate: Boolean(state.debateSkips[viewerId]),
      myLastWill: state.lastWills[viewerId] ?? '',
      latestTombstone: state.latestTombstone,
      detectiveReport: state.detectiveReports[viewerId] ?? null,
      morningHeadline: state.morningHeadline,
      winner: state.winner,
      conductorChannel: state.conductorChannel,
    };
  }

  private nextDeadline(
    phase: MafiaPhase,
    conductorId: string | null,
    debateDurationMs: number
  ): number | null {
    if (conductorId) return null;
    if (phase === 'DAY_DEBATE') return Date.now() + debateDurationMs;
    const duration = SYSTEM_PHASE_MS[phase];
    return duration ? Date.now() + duration : null;
  }
}