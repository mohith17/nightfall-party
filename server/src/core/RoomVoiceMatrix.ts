import { IGameEngine, Player, VoicePermissions } from '@nightfall/shared';

export function computeRoomVoiceMatrix(
  status: 'LOBBY' | 'IN_GAME',
  players: Player[],
  engine: IGameEngine,
  gameState: unknown,
  spotlightPlayerId: string | null
): Record<string, VoicePermissions> {
  if (status === 'IN_GAME' && gameState) {
    const snap = engine.getPhaseSnapshot(gameState);
    const matrix: Record<string, VoicePermissions> = {};

    for (const [id, perms] of Object.entries(snap.voiceMatrix)) {
      matrix[id] = {
        canSpeakTo: [...perms.canSpeakTo],
        canHearFrom: [...perms.canHearFrom],
        isGhostChannel: perms.isGhostChannel,
      };
    }

    // Waiting Lounge late-joiners stay listen-only until the round ends
    const activeIds = players.filter((p) => !p.inWaitingLounge).map((p) => p.id);
    for (const p of players) {
      if (p.inWaitingLounge) {
        matrix[p.id] = {
          canSpeakTo: [],
          canHearFrom: activeIds.filter((id) => id !== p.id),
          isGhostChannel: false,
        };
      }
    }

    // Pass the Mic spotlight restriction during Day Debate
    if (spotlightPlayerId) {
      for (const [id, perms] of Object.entries(matrix)) {
        if (!perms.isGhostChannel) {
          matrix[id] = {
            ...perms,
            canSpeakTo: id === spotlightPlayerId ? perms.canSpeakTo : [],
          };
        }
      }
    }

    // Link 2+ Mafia or 2+ Detectives on their active night turn
    const roleByPhase: Record<string, string> = {
      NIGHT_MAFIA: 'MAFIA',
      NIGHT_DOCTOR: 'DOCTOR',
      NIGHT_DETECTIVE: 'DETECTIVE',
    };
    const activeRole = roleByPhase[snap.phaseName];
    if (activeRole) {
      const activeGroupIds: string[] = [];
      for (const p of players) {
        if (p.inWaitingLounge) continue;
        const view = engine.sanitizeForPlayer(gameState, p.id) as {
          myRole?: string;
          isAlive?: boolean;
        } | null;
        if (view?.isAlive && view.myRole === activeRole) {
          activeGroupIds.push(p.id);
        }
      }

      if (activeGroupIds.length >= 2) {
        for (const memberId of activeGroupIds) {
          const teammates = activeGroupIds.filter((id) => id !== memberId);
          const existing = matrix[memberId] ?? {
            canSpeakTo: [],
            canHearFrom: [],
            isGhostChannel: false,
          };
          matrix[memberId] = {
            ...existing,
            canSpeakTo: Array.from(new Set([...existing.canSpeakTo, ...teammates])),
            canHearFrom: Array.from(new Set([...existing.canHearFrom, ...teammates])),
          };
        }
      }
    }

    return matrix;
  }

  const allIds = players.map((p) => p.id);
  const matrix: Record<string, VoicePermissions> = {};
  for (const id of allIds) {
    const others = allIds.filter((other) => other !== id);
    matrix[id] = {
      canSpeakTo: allIds,
      canHearFrom: others,
      isGhostChannel: false,
    };
  }
  return matrix;
}