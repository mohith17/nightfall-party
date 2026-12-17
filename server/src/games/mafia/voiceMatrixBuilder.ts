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

  if (state.phase === 'GAME_OVER') {
    const everyone = [...aliveIds, ...ghostIds, ...(cId ? [cId] : [])];
    for (const id of everyone) {
      matrix[id] = {
        canSpeakTo: everyone.filter((other) => other !== id),
        canHearFrom: everyone.filter((other) => other !== id),
        isGhostChannel: false,
      };
    }
    return matrix;
  }

  // Open day voice strictly in DAY_DEBATE and DAY_VOTING (living players only; ghosts never heard by living)
  if (state.phase === 'DAY_DEBATE' || state.phase === 'DAY_VOTING') {
    const daySpeakers = [...aliveIds, ...(cId ? [cId] : [])];
    for (const id of daySpeakers) {
      matrix[id] = {
        canSpeakTo: daySpeakers.filter((other) => other !== id),
        canHearFrom: daySpeakers.filter((other) => other !== id),
        isGhostChannel: false,
      };
    }
    for (const id of ghostIds) {
      matrix[id] = {
        canSpeakTo: ghostIds.filter((g) => g !== id),
        canHearFrom: [...daySpeakers, ...ghostIds].filter((other) => other !== id),
        isGhostChannel: true,
      };
    }
    return matrix;
  }

  // ROLE_REVEAL, NIGHT_MAFIA, NIGHT_DOCTOR, NIGHT_DETECTIVE, MORNING_REVEAL:
  // Strict silence for all living players (zero green mic leaks); Ghosts stay isolated
  // Determine which living players the Human Conductor is currently whispering to
  const conductorTargetIds = cId
    ? state.conductorChannel === 'ALL'
      ? aliveIds
      : allPlayers
          .filter((p) => p.isAlive && p.role === state.conductorChannel)
          .map((p) => p.id)
    : [];

  for (const p of allPlayers) {
    if (!p.isAlive) {
      matrix[p.id] = {
        canSpeakTo: ghostIds.filter((g) => g !== p.id),
        canHearFrom: [...aliveIds, ...ghostIds].filter((other) => other !== p.id),
        isGhostChannel: true,
      };
    } else {
      const canHearConductor = Boolean(cId && conductorTargetIds.includes(p.id));
      matrix[p.id] = {
        // Living players stay silent at night (2+ faction voice is added in RoomVoiceMatrix)
        canSpeakTo: [],
        canHearFrom: canHearConductor && cId ? [cId] : [],
        isGhostChannel: false,
      };
    }
  }

  if (cId) {
    matrix[cId] = {
      canSpeakTo: conductorTargetIds,
      canHearFrom: conductorTargetIds,
      isGhostChannel: false,
    };
  }

  return matrix;
}