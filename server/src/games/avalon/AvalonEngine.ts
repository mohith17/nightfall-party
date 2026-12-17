import {
  AvalonAction,
  AvalonClientView,
  AvalonMissionRecord,
  AvalonRole,
  GamePhaseSnapshot,
  IGameEngine,
} from '@nightfall/shared';
import {
  AVALON_TEAM_SIZES,
  buildAvalonVoiceMatrix,
  getAvalonAssassinId,
  InternalAvalonState,
  nextAvalonDeadline,
  shuffleList,
} from './avalonHelpers.js';

export type { InternalAvalonState };

export class AvalonEngine implements IGameEngine<InternalAvalonState, AvalonAction> {
  readonly gameId = 'avalon';
  readonly minPlayers = 4;
  readonly maxPlayers = 10;

  async initGame(playerIds: string[], conductorId: string | null): Promise<InternalAvalonState> {
    const count = Math.min(10, Math.max(4, playerIds.length));
    const evilTotal = count >= 10 ? 4 : count >= 7 ? 3 : count >= 5 ? 2 : 1;

    const deck: AvalonRole[] = ['ORACLE', 'ASSASSIN'];
    for (let i = 1; i < evilTotal; i++) deck.push('SABOTEUR');
    while (deck.length < count) deck.push('LOYALIST');

    const shuffledRoles = shuffleList(deck);
    const roles: Record<string, AvalonRole> = {};
    playerIds.forEach((id, idx) => {
      roles[id] = shuffledRoles[idx] ?? 'LOYALIST';
    });

    const sizes = AVALON_TEAM_SIZES[count] ?? AVALON_TEAM_SIZES[5];
    const missions: AvalonMissionRecord[] = sizes.map((size, idx) => ({
      missionNumber: idx + 1,
      requiredSize: size,
      requiresTwoFails: count >= 7 && idx === 3,
      status: idx === 0 ? 'ACTIVE' : 'PENDING',
      sabotageCount: null,
    }));

    return {
      phase: 'ROLE_REVEAL',
      phaseEndsAt: nextAvalonDeadline('ROLE_REVEAL', conductorId),
      conductorId,
      playerOrder: shuffleList(playerIds),
      leftPlayerIds: [],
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
    if (state.playerOrder.length === 0) return '';
    return state.playerOrder[state.leaderIndex % state.playerOrder.length];
  }

  private getCurrentMission(state: InternalAvalonState): AvalonMissionRecord {
    return state.missions[state.missionNumber - 1];
  }

  onPlayerLeave(state: InternalAvalonState, playerId: string): void {
    if (state.phase === 'GAME_OVER') return;

    // Conductor left: switch back to System Auto timers
    if (playerId === state.conductorId) {
      state.conductorId = null;
      state.phaseEndsAt = nextAvalonDeadline(state.phase, null);
      return;
    }

    const idx = state.playerOrder.indexOf(playerId);
    if (idx === -1) return;

    if (!state.leftPlayerIds.includes(playerId)) state.leftPlayerIds.push(playerId);
    state.playerOrder.splice(idx, 1);
    if (idx < state.leaderIndex) state.leaderIndex = Math.max(0, state.leaderIndex - 1);
    if (state.playerOrder.length > 0) state.leaderIndex %= state.playerOrder.length;

    state.proposedTeamIds = state.proposedTeamIds.filter((id) => id !== playerId);
    delete state.teamVotes[playerId];
    delete state.missionCards[playerId];

    // Shrink upcoming mission sizes if remaining players dropped below required count
    for (const m of state.missions) {
      if (m.status === 'ACTIVE' || m.status === 'PENDING') {
        m.requiredSize = Math.min(m.requiredSize, Math.max(1, state.playerOrder.length));
      }
    }

    const evilLeft = state.playerOrder.filter(
      (id) => state.roles[id] === 'SABOTEUR' || state.roles[id] === 'ASSASSIN'
    ).length;
    const goodLeft = state.playerOrder.length - evilLeft;

    if (evilLeft === 0) {
      state.winner = 'LOYALISTS';
      state.headline = '🛡️ All Saboteurs left the Council — Loyalists win!';
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
      return;
    }
    if (goodLeft === 0 || state.playerOrder.length < 3) {
      state.winner = 'SABOTEURS';
      state.headline = '💀 Council collapsed due to departures — Saboteurs win!';
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
      return;
    }

    if (state.phase === 'ASSASSIN_SHOT' && state.roles[playerId] === 'ORACLE') {
      state.winner = 'SABOTEURS';
      state.headline = '🗡️ The Oracle fled during the final shot — Saboteurs win!';
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
      return;
    }

    if (
      state.phase === 'TEAM_VOTE' &&
      state.playerOrder.every((id) => id in state.teamVotes) &&
      state.phaseEndsAt
    ) {
      state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
    } else if (
      state.phase === 'MISSION_ACTION' &&
      state.proposedTeamIds.every((id) => id in state.missionCards) &&
      state.phaseEndsAt
    ) {
      state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
    }
  }

  hasParticipantLeft(state: InternalAvalonState, playerId: string): boolean {
    return state.leftPlayerIds.includes(playerId);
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
      } else if (action.type === 'SUBMIT_TEAM' && state.proposedTeamIds.length === mission.requiredSize) {
        this.enterTeamVote(state);
      }
      return state;
    }

    if (state.phase === 'TEAM_VOTE' && action.type === 'VOTE_TEAM') {
      if (!state.playerOrder.includes(playerId)) return state;
      state.teamVotes[playerId] = action.approve;
      if (state.playerOrder.every((id) => id in state.teamVotes) && state.phaseEndsAt) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
      }
      return state;
    }

    if (state.phase === 'MISSION_ACTION' && action.type === 'PLAY_MISSION_CARD') {
      if (!state.proposedTeamIds.includes(playerId)) return state;
      const role = state.roles[playerId];
      const isEvil = role === 'SABOTEUR' || role === 'ASSASSIN';
      state.missionCards[playerId] = isEvil ? action.success : true;
      if (state.proposedTeamIds.every((id) => id in state.missionCards) && state.phaseEndsAt) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
      }
      return state;
    }

    if (state.phase === 'ASSASSIN_SHOT' && action.type === 'ASSASSIN_GUESS') {
      if (playerId === getAvalonAssassinId(state) && state.playerOrder.includes(action.targetId)) {
        this.resolveAssassinShot(state, action.targetId);
      }
    }
    return state;
  }

  private enterTeamVote(state: InternalAvalonState): void {
    const mission = this.getCurrentMission(state);
    for (const pid of state.playerOrder) {
      if (state.proposedTeamIds.length >= mission.requiredSize) break;
      if (!state.proposedTeamIds.includes(pid)) state.proposedTeamIds.push(pid);
    }
    state.teamVotes = {};
    state.phase = 'TEAM_VOTE';
    state.headline = 'Council vote: Approve or Reject this mission squad!';
    state.phaseEndsAt = nextAvalonDeadline('TEAM_VOTE', state.conductorId);
  }

  private resolveTeamVote(state: InternalAvalonState): void {
    for (const pid of state.playerOrder) {
      if (!(pid in state.teamVotes)) state.teamVotes[pid] = true;
    }
    state.lastTeamVotes = { ...state.teamVotes };

    const approves = Object.values(state.teamVotes).filter(Boolean).length;
    if (approves <= state.playerOrder.length / 2) {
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
      state.headline = `Squad rejected (${approves}/${state.playerOrder.length})! Leadership rotates.`;
      state.phaseEndsAt = nextAvalonDeadline('TEAM_PROPOSAL', state.conductorId);
      return;
    }

    state.rejectedProposalStreak = 0;
    state.missionCards = {};
    state.phase = 'MISSION_ACTION';
    state.headline = 'Squad approved! Chosen operatives are locking in secret mission cards...';
    state.phaseEndsAt = nextAvalonDeadline('MISSION_ACTION', state.conductorId);
  }

  private resolveMissionAction(state: InternalAvalonState): void {
    const mission = this.getCurrentMission(state);
    for (const pid of state.proposedTeamIds) {
      if (!(pid in state.missionCards)) state.missionCards[pid] = true;
    }

    const sabotageCount = Object.values(state.missionCards).filter((ok) => !ok).length;
    const failed = sabotageCount >= (mission.requiresTwoFails ? 2 : 1);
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
    state.phaseEndsAt = nextAvalonDeadline('MISSION_REVEAL', state.conductorId);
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
      state.phaseEndsAt = nextAvalonDeadline('TEAM_PROPOSAL', state.conductorId);
    } else if (state.phase === 'TEAM_PROPOSAL') {
      this.enterTeamVote(state);
    } else if (state.phase === 'TEAM_VOTE') {
      this.resolveTeamVote(state);
    } else if (state.phase === 'MISSION_ACTION') {
      this.resolveMissionAction(state);
    } else if (state.phase === 'MISSION_REVEAL') {
      if (state.saboteurScore >= 3) {
        state.winner = 'SABOTEURS';
        state.headline = '🕵️ Saboteurs ruined 3 missions and took over the Council!';
        state.phase = 'GAME_OVER';
        state.phaseEndsAt = null;
      } else if (state.loyalistScore >= 3) {
        state.phase = 'ASSASSIN_SHOT';
        state.headline = '🗡️ Loyalists reached 3 missions—Assassin gets 1 final shot at the Oracle!';
        state.phaseEndsAt = nextAvalonDeadline('ASSASSIN_SHOT', state.conductorId);
      } else {
        state.missionNumber += 1;
        state.missions[state.missionNumber - 1].status = 'ACTIVE';
        state.leaderIndex = (state.leaderIndex + 1) % state.playerOrder.length;
        state.proposedTeamIds = [];
        state.teamVotes = {};
        state.missionCards = {};
        state.phase = 'TEAM_PROPOSAL';
        state.headline = `Mission ${state.missionNumber}: Debate & propose the next squad!`;
        state.phaseEndsAt = nextAvalonDeadline('TEAM_PROPOSAL', state.conductorId);
      }
    } else if (state.phase === 'ASSASSIN_SHOT') {
      state.winner = 'LOYALISTS';
      state.headline = '⏳ Assassin ran out of time—Loyalists win!';
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
    }
    return state;
  }

  getPhaseSnapshot(state: InternalAvalonState): GamePhaseSnapshot {
    return {
      phaseName: state.phase,
      endsAt: state.phaseEndsAt,
      conductorMode: state.conductorId ? 'HUMAN' : 'SYSTEM',
      voiceMatrix: buildAvalonVoiceMatrix(state),
      audioCue: `CUE_${state.phase}`,
    };
  }

  sanitizeForPlayer(state: InternalAvalonState, viewerId: string): AvalonClientView {
    const isConductor = viewerId === state.conductorId;
    const myRole: AvalonRole | 'CONDUCTOR' = isConductor ? 'CONDUCTOR' : (state.roles[viewerId] ?? 'LOYALIST');
    const isEvil = myRole === 'SABOTEUR' || myRole === 'ASSASSIN';
    const canSeeEvil = isConductor || state.phase === 'GAME_OVER' || myRole === 'ORACLE' || isEvil;

    const knownEvilIds = canSeeEvil
      ? state.playerOrder.filter((id) => state.roles[id] === 'SABOTEUR' || state.roles[id] === 'ASSASSIN')
      : [];

    const revealVotes =
      state.phase === 'MISSION_ACTION' || state.phase === 'MISSION_REVEAL' || state.phase === 'GAME_OVER';

    return {
      phase: state.phase,
      missionNumber: state.missionNumber,
      rejectedProposalStreak: state.rejectedProposalStreak,
      leaderId: this.getLeaderId(state),
      requiredTeamSize: this.getCurrentMission(state)?.requiredSize ?? 2,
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
      assassinId: getAvalonAssassinId(state),
      assassinTargetId: state.assassinTargetId,
      winner: state.winner,
    };
  }
}