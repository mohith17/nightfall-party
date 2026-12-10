import { ConductorWhisperChannel, MafiaPhase, MafiaRole } from '@nightfall/shared';

export interface MafiaParticipant {
  id: string;
  role: MafiaRole;
  isAlive: boolean;
}

export interface InternalMafiaState {
  round: number;
  phase: MafiaPhase;
  phaseEndsAt: number | null;
  conductorId: string | null;
  participants: Record<string, MafiaParticipant>;
  mafiaVotes: Record<string, string>;
  doctorTarget: string | null;
  detectiveTarget: string | null;
  detectiveReports: Record<string, { targetId: string; isMafia: boolean }>;
  dayVotes: Record<string, string | null>;
  debateSkips: Record<string, boolean>;
  morningHeadline: string | null;
  winner: 'TOWN' | 'MAFIA' | null;
  conductorChannel: ConductorWhisperChannel;
}

export const SYSTEM_PHASE_MS: Record<MafiaPhase, number | null> = {
  ROLE_REVEAL: 8_000,
  NIGHT_MAFIA: 25_000,
  NIGHT_DOCTOR: 15_000,
  NIGHT_DETECTIVE: 15_000,
  MORNING_REVEAL: 7_000,
  DAY_DEBATE: 90_000,
  DAY_VOTING: 30_000,
  GAME_OVER: null,
};