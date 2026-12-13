import { randomInt } from 'node:crypto';
import {
  AvalonAction,
  AvalonClientView,
  AvalonMissionRecord,
  AvalonPhase,
  AvalonRole,
  AvalonWinner,
  GamePhaseSnapshot,
  IGameEngine,
  VoicePermissions,
} from '@nightfall/shared';

export interface InternalAvalonState {
  phase: AvalonPhase;
  phaseEndsAt: number | null;
  conductorId: string | null;
  playerOrder: string[];
  roles: Record<string, AvalonRole>;
  leaderIndex: number;
  missionNumber: number;
  rejectedProposalStreak: number;
  proposedTeamIds: string[];
  teamVotes: Record<string, boolean>;
  lastTeamVotes: Record<string, boolean>;
  missionCards: Record<string, boolean>;
  missions: AvalonMissionRecord[];
  loyalistScore: number;
  saboteurScore: number;
  headline: string | null;
  assassinTargetId: string | null;
  winner: AvalonWinner;
}

const TEAM_SIZES: Record<number, number[]> = {
  4: [2, 3, 2, 3, 3],
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5],
};

const PHASE_MS: Record<AvalonPhase, number | null> = {
  ROLE_REVEAL: 10_000,
  TEAM_PROPOSAL: 45_000,
  TEAM_VOTE: 25_000,
  MISSION_ACTION: 20_000,
  MISSION_REVEAL: 7_000,
  ASSASSIN_SHOT: 25_000,
  GAME_OVER: null,
};

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class AvalonEngine implements IGameEngine<InternalAvalonState, AvalonAction> {
  readonly gameId = 'avalon';
  readonly minPlayers = 4;
  readonly maxPlayers = 10;

  async initGame(
    playerIds: string[],
    conductorId: string | null
  ): Promise<InternalAvalonState> {
    const count = Math.min(10, Math.max(4, playerIds.length));
    const evilTotal = count >= 10 ? 4 : count >= 7 ? 3 : count >= 5 ? 2 : 1;

    const deck: AvalonRole[] = ['ORACLE', 'ASSASSIN'];
    for (let i = 1; i < evilTotal; i++) deck.push('SABOTEUR');
    while (deck.length < count) deck.push('LOYALIST');

    const shuffledRoles = shuffle(deck);
    const roles: Record<string, AvalonRole> = {};
    playerIds.forEach((id, idx) => {
      roles[id] = shuffledRoles[idx] ?? 'LOYALIST';
    });

    const sizes = TEAM_SIZES[count] ?? TEAM_SIZES[5];
    const missions: AvalonMissionRecord[] = sizes.map((size, idx) => ({
      missionNumber: idx + 1,
      requiredSize: size,
      requiresTwoFails: count >= 7 && idx === 3,
      status: idx === 0 ? 'ACTIVE' : 'PENDING',
      sabotageCount: null,
    }));

    return {
      phase: 'ROLE_REVEAL',
      phaseEndsAt: this.nextDeadline('ROLE_REVEAL', conductorId),
      conductorId,
      playerOrder: shuffle(playerIds),
      roles,
      leaderIndex: 0,
      missionNumber: 1,
      rejectedProposalStreak: 0,
      proposedTeamIds: [],
      teamVotes: {},
      lastTeamVotes: {},
      missionCards: {},
      missions,
      loyalistScore: 0,
      saboteurScore: 0,
      headline: 'Check your secret allegiance—Oracle & Saboteurs, note your intel!',
      assassinTargetId: null,
      winner: null,
    };
  }

  private getLeaderId(state: InternalAvalonState): string {
    return state.playerOrder[state.leaderIndex % state.playerOrder.length];
  }

  private getCurrentMission(state: InternalAvalonState): AvalonMissionRecord {
    return state.missions[state.missionNumber - 1];
  }

  private getAssassinId(state: InternalAvalonState): string | null {
    return (
      state.playerOrder.find((id) => state.roles[id] === 'ASSASSIN') ??
      state.playerOrder.find((id) => state.roles[id] === 'SABOTEUR') ??
      null
    );
  }

  async handleAction(
    state: InternalAvalonState,
    playerId: string,
    action: AvalonAction
  ): Promise<InternalAvalonState> {
    const leaderId = this.getLeaderId(state);
    const mission = this.getCurrentMission(state);

    if (state.phase === 'TEAM_PROPOSAL' && playerId === leaderId) {
      if (action.type === 'TOGGLE_NOMINEE' && state.playerOrder.includes(action.targetId)) {
        if (state.proposedTeamIds.includes(action.targetId)) {
          state.proposedTeamIds = state.proposedTeamIds.filter((id) => id !== action.targetId);
        } else if (state.proposedTeamIds.length < mission.requiredSize) {
          state.proposedTeamIds.push(action.targetId);
        }
      } else if (
        action.type === 'SUBMIT_TEAM' &&
        state.proposedTeamIds.length === mission.requiredSize
      ) {
        this.enterTeamVote(state);
      }
      return state;
    }

    if (state.phase === 'TEAM_VOTE' && action.type === 'VOTE_TEAM') {
      if (!state.playerOrder.includes(playerId)) return state;
      state.teamVotes[playerId] = action.approve;
      if (
        state.playerOrder.every((id) => id in state.teamVotes) &&
        state.phaseEndsAt
      ) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
      }
      return state;
    }

    if (state.phase === 'MISSION_ACTION' && action.type === 'PLAY_MISSION_CARD') {
      if (!state.proposedTeamIds.includes(playerId)) return state;
      const role = state.roles[playerId];
      const isEvil = role === 'SABOTEUR' || role === 'ASSASSIN';
      // Good players can only play Success
      state.missionCards[playerId] = isEvil ? action.success : true;

      if (
        state.proposedTeamIds.every((id) => id in state.missionCards) &&
        state.phaseEndsAt
      ) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
      }
      return state;
    }

    if (state.phase === 'ASSASSIN_SHOT' && action.type === 'ASSASSIN_GUESS') {
      if (playerId === this.getAssassinId(state) && state.playerOrder.includes(action.targetId)) {
        this.resolveAssassinShot(state, action.targetId);
      }
      return state;
    }

    return state;
  }

  private enterTeamVote(state: InternalAvalonState): void {
    const mission = this.getCurrentMission(state);
    // Auto-fill remaining nominees if leader timed out
    for (const pid of state.playerOrder) {
      if (state.proposedTeamIds.length >= mission.requiredSize) break;
      if (!state.proposedTeamIds.includes(pid)) {
        state.proposedTeamIds.push(pid);
      }
    }
    state.teamVotes = {};
    state.phase = 'TEAM_VOTE';
    state.headline = 'Council vote: Approve or Reject this mission squad!';
    state.phaseEndsAt = this.nextDeadline('TEAM_VOTE', state.conductorId);
  }

  private resolveTeamVote(state: InternalAvalonState): void {
    // Uncast votes default to Approve so AFK players don't stall the council
    for (const pid of state.playerOrder) {
      if (!(pid in state.teamVotes)) {
        state.teamVotes[pid] = true;
      }
    }
    state.lastTeamVotes = { ...state.teamVotes };

    const approves = Object.values(state.teamVotes).filter(Boolean).length;
    const approved = approves > state.playerOrder.length / 2;

    if (!approved) {
      state.rejectedProposalStreak += 1;
      if (state.rejectedProposalStreak >= 5) {
        state.winner = 'SABOTEURS';
        state.headline = '💀 5 proposals rejected in a row—Council collapsed! Saboteurs win!';
        state.phase = 'GAME_OVER';
        state.phaseEndsAt = null;
        return;
      }

      state.leaderIndex = (state.leaderIndex + 1) % state.playerOrder.length;
      state.proposedTeamIds = [];
      state.teamVotes = {};
      state.phase = 'TEAM_PROPOSAL';
      state.headline = `Squad rejected (${approves}/${state.playerOrder.length})! Leadership passes to the next member.`;
      state.phaseEndsAt = this.nextDeadline('TEAM_PROPOSAL', state.conductorId);
      return;
    }

    state.rejectedProposalStreak = 0;
    state.missionCards = {};
    state.phase = 'MISSION_ACTION';
    state.headline = 'Squad approved! Chosen operatives are locking in secret mission cards...';
    state.phaseEndsAt = this.nextDeadline('MISSION_ACTION', state.conductorId);
  }

  private resolveMissionAction(state: InternalAvalonState): void {
    const mission = this.getCurrentMission(state);
    for (const pid of state.proposedTeamIds) {
      if (!(pid in state.missionCards)) {
        state.missionCards[pid] = true;
      }
    }

    const sabotageCount = Object.values(state.missionCards).filter((ok) => !ok).length;
    const neededFails = mission.requiresTwoFails ? 2 : 1;
    const failed = sabotageCount >= neededFails;

    mission.sabotageCount = sabotageCount;
    mission.status = failed ? 'SABOTAGED' : 'SUCCESS';

    if (failed) {
      state.saboteurScore += 1;
      state.headline = `💥 MISSION ${mission.missionNumber} SABOTAGED (${sabotageCount} sabotage card${sabotageCount > 1 ? 's' : ''})!`;
    } else {
      state.loyalistScore += 1;
      state.headline = `🛡️ MISSION ${mission.missionNumber} SUCCEEDED!`;
    }

    state.phase = 'MISSION_REVEAL';
    state.phaseEndsAt = this.nextDeadline('MISSION_REVEAL', state.conductorId);
  }

  private resolveAssassinShot(state: InternalAvalonState, targetId: string): void {
    state.assassinTargetId = targetId;
    if (state.roles[targetId] === 'ORACLE') {
      state.winner = 'SABOTEURS';
      state.headline = '🗡️ BULLSEYE! The Assassin sniped the Oracle and stole the match!';
    } else {
      state.winner = 'LOYALISTS';
      state.headline = '🛡️ The Assassin missed the Oracle! Loyalists secure victory!';
    }
    state.phase = 'GAME_OVER';
    state.phaseEndsAt = null;
  }

  async onTimerExpire(state: InternalAvalonState): Promise<InternalAvalonState> {
    if (state.phase === 'ROLE_REVEAL') {
      state.phase = 'TEAM_PROPOSAL';
      state.headline = 'Council Leader: nominate operatives for Mission 1.';
      state.phaseEndsAt = this.nextDeadline('TEAM_PROPOSAL', state.conductorId);
      return state;
    }

    if (state.phase === 'TEAM_PROPOSAL') {
      this.enterTeamVote(state);
      return state;
    }

    if (state.phase === 'TEAM_VOTE') {
      this.resolveTeamVote(state);
      return state;
    }

    if (state.phase === 'MISSION_ACTION') {
      this.resolveMissionAction(state);
      return state;
    }

    if (state.phase === 'MISSION_REVEAL') {
      if (state.saboteurScore >= 3) {
        state.winner = 'SABOTEURS';
        state.headline = '🕵️ Saboteurs ruined 3 missions and took over the Council!';
        state.phase = 'GAME_OVER';
        state.phaseEndsAt = null;
        return state;
      }

      if (state.loyalistScore >= 3) {
        state.phase = 'ASSASSIN_SHOT';
        state.headline = '🗡️ Loyalists reached 3 missions—Assassin gets 1 final shot to snipe the Oracle!';
        state.phaseEndsAt = this.nextDeadline('ASSASSIN_SHOT', state.conductorId);
        return state;
      }

      state.missionNumber += 1;
      state.missions[state.missionNumber - 1].status = 'ACTIVE';
      state.leaderIndex = (state.leaderIndex + 1) % state.playerOrder.length;
      state.proposedTeamIds = [];
      state.teamVotes = {};
      state.missionCards = {};
      state.phase = 'TEAM_PROPOSAL';
      state.headline = `Mission ${state.missionNumber}: Debate & propose the next squad!`;
      state.phaseEndsAt = this.nextDeadline('TEAM_PROPOSAL', state.conductorId);
      return state;
    }

    if (state.phase === 'ASSASSIN_SHOT') {
      state.winner = 'LOYALISTS';
      state.headline = '⏳ Assassin ran out of time—Loyalists win!';
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
      return state;
    }

    return state;
  }

  getPhaseSnapshot(state: InternalAvalonState): GamePhaseSnapshot {
    const allIds = [...state.playerOrder];
    if (state.conductorId) allIds.push(state.conductorId);

    const silentPhase = state.phase === 'ROLE_REVEAL' || state.phase === 'MISSION_ACTION';
    const matrix: Record<string, VoicePermissions> = {};

    for (const id of allIds) {
      const isConductor = id === state.conductorId;
      const others = allIds.filter((other) => other !== id);
      matrix[id] = {
        canSpeakTo: !silentPhase || isConductor ? others : [],
        canHearFrom: others,
        isGhostChannel: false,
      };
    }

    return {
      phaseName: state.phase,
      endsAt: state.phaseEndsAt,
      conductorMode: state.conductorId ? 'HUMAN' : 'SYSTEM',
      voiceMatrix: matrix,
      audioCue: `CUE_${state.phase}`,
    };
  }

  sanitizeForPlayer(state: InternalAvalonState, viewerId: string): AvalonClientView {
    const isConductor = viewerId === state.conductorId;
    const myRole: AvalonRole | 'CONDUCTOR' = isConductor
      ? 'CONDUCTOR'
      : (state.roles[viewerId] ?? 'LOYALIST');

    const isEvil = myRole === 'SABOTEUR' || myRole === 'ASSASSIN';
    const canSeeEvil = isConductor || state.phase === 'GAME_OVER' || myRole === 'ORACLE' || isEvil;

    const knownEvilIds = canSeeEvil
      ? state.playerOrder.filter(
          (id) => state.roles[id] === 'SABOTEUR' || state.roles[id] === 'ASSASSIN'
        )
      : [];

    const revealVotes =
      state.phase === 'MISSION_ACTION' ||
      state.phase === 'MISSION_REVEAL' ||
      state.phase === 'GAME_OVER';

    const mission = this.getCurrentMission(state);

    return {
      phase: state.phase,
      missionNumber: state.missionNumber,
      rejectedProposalStreak: state.rejectedProposalStreak,
      leaderId: this.getLeaderId(state),
      requiredTeamSize: mission?.requiredSize ?? 2,
      proposedTeamIds: state.proposedTeamIds,
      myRole,
      knownEvilIds,
      players: state.playerOrder.map((id) => {
        const actualRole = state.roles[id];
        const showActual =
          isConductor ||
          state.phase === 'GAME_OVER' ||
          id === viewerId ||
          (isEvil && (actualRole === 'SABOTEUR' || actualRole === 'ASSASSIN'));

        return {
          id,
          role: showActual ? actualRole : 'UNKNOWN',
          hasVotedTeam: id in state.teamVotes,
          lastVoteApprove: revealVotes ? (state.lastTeamVotes[id] ?? null) : null,
          onMissionTeam: state.proposedTeamIds.includes(id),
          hasPlayedMission: id in state.missionCards,
        };
      }),
      myTeamVote: state.teamVotes[viewerId] ?? null,
      myMissionCard: state.missionCards[viewerId] ?? null,
      missions: state.missions,
      loyalistScore: state.loyalistScore,
      saboteurScore: state.saboteurScore,
      headline: state.headline,
      assassinId: this.getAssassinId(state),
      assassinTargetId: state.assassinTargetId,
      winner: state.winner,
    };
  }

  private nextDeadline(phase: AvalonPhase, conductorId: string | null): number | null {
    if (conductorId) return null;
    const ms = PHASE_MS[phase];
    return ms ? Date.now() + ms : null;
  }
}