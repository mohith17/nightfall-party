import {
  ConductorWhisperChannel,
  DetectiveCaseEntry,
  MafiaPhase,
  MafiaRole,
} from '@nightfall/shared';

export interface MafiaParticipant {
  id: string;
  name: string;
  role: MafiaRole;
  isAlive: boolean;
  leftGame: boolean;
}

export interface InternalMafiaState {
  round: number;
  phase: MafiaPhase;
  phaseEndsAt: number | null;
  debateDurationMs: number;
  conductorId: string | null;
  participants: Record<string, MafiaParticipant>;
  mafiaVotes: Record<string, string | null>;
  doctorTargets: Record<string, string | null>;
  detectiveTargets: Record<string, string | null>;
  detectiveReports: Record<string, DetectiveCaseEntry | null>;
  detectiveHistory: Record<string, DetectiveCaseEntry[]>;
  nightStatusAlert: string | null;
  dayVotes: Record<string, string | null>;
  debateSkips: Record<string, boolean>;
  lastWills: Record<string, string>;
  revealedWills: Record<string, string>;
  latestTombstone: { playerId: string; playerName: string; will: string } | null;
  morningHeadline: string | null;
  winner: 'TOWN' | 'MAFIA' | null;
  conductorChannel: ConductorWhisperChannel;
}

export const SYSTEM_PHASE_MS: Record<MafiaPhase, number | null> = {
  ROLE_REVEAL: 8_000,
  NIGHT_MAFIA: 25_000,
  NIGHT_DOCTOR: 18_000,
  NIGHT_DETECTIVE: 18_000,
  MORNING_REVEAL: 8_000,
  DAY_DEBATE: 90_000,
  DAY_VOTING: 30_000,
  GAME_OVER: null,
};