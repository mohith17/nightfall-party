import { ConductorMode } from './room.types.js';

export interface VoicePermissions {
  canSpeakTo: string[];    // playerIds allowed to hear this user
  canHearFrom: string[];   // playerIds whose audio tracks this user receives
  isGhostChannel: boolean;
}

export interface GamePhaseSnapshot {
  phaseName: string;
  endsAt: number | null;   // Unix ms timestamp (null if Human Conductor controls pace)
  conductorMode: ConductorMode;
  voiceMatrix: Record<string, VoicePermissions>;
  audioCue?: string;       // Sound/TTS trigger for System Conductor
}

export interface IGameEngine<TState = unknown, TAction = unknown, TSettings = unknown> {
  readonly gameId: string;
  readonly minPlayers: number;
  readonly maxPlayers: number;

  initGame(playerIds: string[], conductorId: string | null, settings?: TSettings): Promise<TState>;
  handleAction(state: TState, playerId: string, action: TAction): Promise<TState>;
  onTimerExpire(state: TState): Promise<TState>;
  getPhaseSnapshot(state: TState): GamePhaseSnapshot;
  sanitizeForPlayer(state: TState, viewerId: string): unknown;

  // Optional lifecycle hooks so any game cleanly handles mid-match disconnects
  onPlayerLeave?(state: TState, playerId: string): void;
  hasParticipantLeft?(state: TState, playerId: string): boolean;
}