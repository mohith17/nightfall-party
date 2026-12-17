import { randomInt } from 'node:crypto';
import {
  AvalonMissionRecord,
  AvalonPhase,
  AvalonRole,
  AvalonWinner,
  VoicePermissions,
} from '@nightfall/shared';

export interface InternalAvalonState {
  phase: AvalonPhase;
  phaseEndsAt: number | null;
  conductorId: string | null;
  playerOrder: string[];
  leftPlayerIds: string[];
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

export const AVALON_TEAM_SIZES: Record<number, number[]> = {
  4: [2, 3, 2, 3, 3],
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5],
};

export const AVALON_PHASE_MS: Record<AvalonPhase, number | null> = {
  ROLE_REVEAL: 10_000,
  TEAM_PROPOSAL: 45_000,
  TEAM_VOTE: 25_000,
  MISSION_ACTION: 20_000,
  MISSION_REVEAL: 7_000,
  ASSASSIN_SHOT: 25_000,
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

export function nextAvalonDeadline(phase: AvalonPhase, conductorId: string | null): number | null {
  if (conductorId) return null;
  const ms = AVALON_PHASE_MS[phase];
  return ms ? Date.now() + ms : null;
}

export function getAvalonAssassinId(state: InternalAvalonState): string | null {
  return (
    state.playerOrder.find((id) => state.roles[id] === 'ASSASSIN') ??
    state.playerOrder.find((id) => state.roles[id] === 'SABOTEUR') ??
    null
  );
}

export function buildAvalonVoiceMatrix(
  state: InternalAvalonState
): Record<string, VoicePermissions> {
  const allIds = [...state.playerOrder];
  if (state.conductorId) allIds.push(state.conductorId);

  // Silence mics during secret card selection so nobody leaks their mission card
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
  return matrix;
}