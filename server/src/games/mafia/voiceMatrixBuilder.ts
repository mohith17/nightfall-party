import { VoicePermissions } from '@nightfall/shared';
import { InternalMafiaState } from './mafiaState.js';

export function buildMafiaVoiceMatrix(
  state: InternalMafiaState
): Record<string, VoicePermissions> {
  const matrix: Record<string, VoicePermissions> = {};
  const allPlayers = Object.values(state.participants);
  const aliveIds = allPlayers.filter((p) => p.isAlive).map((p) => p.id);
  const ghostIds = allPlayers.filter((p) => !p.isAlive).map((p) => p.id);
  const mafiaIds = allPlayers.filter((p) => p.isAlive && p.role === 'MAFIA').map((p) => p.id);
  const cId = state.conductorId;

  const openPhases = ['ROLE_REVEAL', 'DAY_DEBATE', 'DAY_VOTING', 'GAME_OVER'];
  if (openPhases.includes(state.phase)) {
    const speakers = state.phase === 'GAME_OVER' ? [...aliveIds, ...ghostIds] : aliveIds;
    if (cId) speakers.push(cId);

    for (const id of [...aliveIds, ...(cId ? [cId] : [])]) {
      matrix[id] = { canSpeakTo: speakers, canHearFrom: speakers, isGhostChannel: false };
    }
    for (const id of ghostIds) {
      matrix[id] = { canSpeakTo: ghostIds, canHearFrom: [...speakers, ...ghostIds], isGhostChannel: true };
    }
    return matrix;
  }

  // Night & Morning phases: strict role isolation
  const activeNightSpeakers =
    state.phase === 'NIGHT_MAFIA'
      ? [...mafiaIds, ...(cId && state.conductorChannel === 'MAFIA' ? [cId] : [])]
      : cId
        ? [cId]
        : [];

  for (const p of allPlayers) {
    if (!p.isAlive) {
      matrix[p.id] = { canSpeakTo: ghostIds, canHearFrom: [...aliveIds, ...ghostIds], isGhostChannel: true };
      continue;
    }
    const isMafiaTurn = state.phase === 'NIGHT_MAFIA' && p.role === 'MAFIA';
    const hearsConductor =
      cId !== null &&
      (state.phase === 'MORNING_REVEAL' ||
        (state.phase === 'NIGHT_DOCTOR' && p.role === 'DOCTOR' && state.conductorChannel === 'DOCTOR') ||
        (state.phase === 'NIGHT_DETECTIVE' && p.role === 'DETECTIVE' && state.conductorChannel === 'DETECTIVE'));

    matrix[p.id] = {
      canSpeakTo: isMafiaTurn ? activeNightSpeakers : [],
      canHearFrom: isMafiaTurn ? activeNightSpeakers : hearsConductor && cId ? [cId] : [],
      isGhostChannel: false,
    };
  }

  if (cId) {
    const targetGroup =
      state.conductorChannel === 'MAFIA'
        ? mafiaIds
        : state.conductorChannel === 'DOCTOR'
          ? allPlayers.filter((p) => p.isAlive && p.role === 'DOCTOR').map((p) => p.id)
          : state.conductorChannel === 'DETECTIVE'
            ? allPlayers.filter((p) => p.isAlive && p.role === 'DETECTIVE').map((p) => p.id)
            : aliveIds;
    matrix[cId] = { canSpeakTo: targetGroup, canHearFrom: targetGroup, isGhostChannel: false };
  }

  return matrix;
}