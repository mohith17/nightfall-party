import { VoicePermissions } from '@nightfall/shared';
import { InternalMafiaState } from './mafiaState.js';

export function buildMafiaVoiceMatrix(
  state: InternalMafiaState
): Record<string, VoicePermissions> {
  const matrix: Record<string, VoicePermissions> = {};
  const allPlayers = Object.values(state.participants);
  const aliveIds = allPlayers.filter((p) => p.isAlive).map((p) => p.id);
  const ghostIds = allPlayers.filter((p) => !p.isAlive).map((p) => p.id);
  const cId = state.conductorId;

  // Open voice strictly in DAY_DEBATE, DAY_VOTING, and GAME_OVER
  const openPhases = ['DAY_DEBATE', 'DAY_VOTING', 'GAME_OVER'];
  if (openPhases.includes(state.phase)) {
    const speakers = state.phase === 'GAME_OVER' ? [...aliveIds, ...ghostIds] : aliveIds;
    if (cId) speakers.push(cId);

    for (const id of [...aliveIds, ...(cId ? [cId] : [])]) {
      matrix[id] = {
        canSpeakTo: speakers.filter((s) => s !== id),
        canHearFrom: speakers.filter((s) => s !== id),
        isGhostChannel: false,
      };
    }
    for (const id of ghostIds) {
      matrix[id] = {
        canSpeakTo: ghostIds.filter((g) => g !== id),
        canHearFrom: [...speakers, ...ghostIds].filter((s) => s !== id),
        isGhostChannel: true,
      };
    }
    return matrix;
  }

  // ROLE_REVEAL, NIGHT_MAFIA, NIGHT_DOCTOR, NIGHT_DETECTIVE, MORNING_REVEAL:
  // All living players stay muted (no green mic leaks at night); roles coordinate via role chat
  for (const p of allPlayers) {
    if (!p.isAlive) {
      matrix[p.id] = {
        canSpeakTo: ghostIds.filter((g) => g !== p.id),
        canHearFrom: [...aliveIds, ...ghostIds].filter((s) => s !== p.id),
        isGhostChannel: true,
      };
    } else {
      matrix[p.id] = {
        canSpeakTo: [],
        canHearFrom: cId ? [cId] : [],
        isGhostChannel: false,
      };
    }
  }

  if (cId) {
    matrix[cId] = {
      canSpeakTo: aliveIds,
      canHearFrom: aliveIds,
      isGhostChannel: false,
    };
  }

  return matrix;
}