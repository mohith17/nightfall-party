import { randomInt } from 'node:crypto';
import {
  GamePhaseSnapshot,
  IGameEngine,
  VoicePermissions,
  WavelengthAction,
  WavelengthClientView,
  WavelengthPhase,
  WavelengthTeam,
} from '@nightfall/shared';
import { pickSpectrumCard } from './spectrumDeck.js';

export interface InternalWavelengthState {
  phase: WavelengthPhase;
  phaseEndsAt: number | null;
  conductorId: string | null;
  round: number;
  targetScore: number;
  crimsonScore: number;
  indigoScore: number;
  teams: Record<string, WavelengthTeam>;
  crimsonOrder: string[];
  indigoOrder: string[];
  leftPlayerIds: string[];
  crimsonPsychicIdx: number;
  indigoPsychicIdx: number;
  activeTeam: WavelengthTeam;
  leftLabel: string;
  rightLabel: string;
  targetCenter: number;
  clueText: string | null;
  dialPosition: number;
  opponentBet: 'LEFT' | 'RIGHT' | null;
  lastPointsAwarded: { teamPoints: number; bonusPoint: boolean; exactHit: boolean } | null;
  headline: string | null;
  winner: WavelengthTeam | 'TIE' | null;
}

const PHASE_MS: Record<WavelengthPhase, number | null> = {
  PSYCHIC_CLUE: 35_000,
  TEAM_DIAL: 45_000,
  OPPONENT_BET: 20_000,
  REVEAL_SCORE: 8_000,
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

export class WavelengthEngine implements IGameEngine<InternalWavelengthState, WavelengthAction> {
  readonly gameId = 'wavelength';
  readonly minPlayers = 4;
  readonly maxPlayers = 15;

  async initGame(playerIds: string[], conductorId: string | null): Promise<InternalWavelengthState> {
    const shuffled = shuffle(playerIds);
    const teams: Record<string, WavelengthTeam> = {};
    const crimsonOrder: string[] = [];
    const indigoOrder: string[] = [];

    shuffled.forEach((id, idx) => {
      const team: WavelengthTeam = idx % 2 === 0 ? 'CRIMSON' : 'INDIGO';
      teams[id] = team;
      if (team === 'CRIMSON') crimsonOrder.push(id);
      else indigoOrder.push(id);
    });

    const card = pickSpectrumCard();
    return {
      phase: 'PSYCHIC_CLUE',
      phaseEndsAt: this.nextDeadline('PSYCHIC_CLUE', conductorId),
      conductorId,
      round: 1,
      targetScore: 10,
      crimsonScore: 0,
      indigoScore: 0,
      teams,
      crimsonOrder,
      indigoOrder,
      leftPlayerIds: [],
      crimsonPsychicIdx: 0,
      indigoPsychicIdx: 0,
      activeTeam: 'CRIMSON',
      leftLabel: card.leftLabel,
      rightLabel: card.rightLabel,
      targetCenter: card.targetCenter,
      clueText: null,
      dialPosition: 50,
      opponentBet: null,
      lastPointsAwarded: null,
      headline: 'Team Crimson Psychic: check the hidden zone and give 1 clue!',
      winner: null,
    };
  }

  private getCurrentPsychicId(state: InternalWavelengthState): string {
    const order = state.activeTeam === 'CRIMSON' ? state.crimsonOrder : state.indigoOrder;
    const idx = state.activeTeam === 'CRIMSON' ? state.crimsonPsychicIdx : state.indigoPsychicIdx;
    if (order.length === 0) return '';
    return order[idx % order.length];
  }

  onPlayerLeave(state: InternalWavelengthState, playerId: string): void {
    if (state.phase === 'GAME_OVER') return;

    // Conductor left: resume System Auto timers immediately
    if (playerId === state.conductorId) {
      state.conductorId = null;
      state.phaseEndsAt = this.nextDeadline(state.phase, null);
      return;
    }

    if (!(playerId in state.teams)) return;
    const wasPsychic = this.getCurrentPsychicId(state) === playerId;

    if (!state.leftPlayerIds.includes(playerId)) state.leftPlayerIds.push(playerId);
    delete state.teams[playerId];
    state.crimsonOrder = state.crimsonOrder.filter((id) => id !== playerId);
    state.indigoOrder = state.indigoOrder.filter((id) => id !== playerId);

    const remaining = state.crimsonOrder.length + state.indigoOrder.length;
    if (remaining < 2) {
      state.winner =
        state.crimsonScore > state.indigoScore
          ? 'CRIMSON'
          : state.indigoScore > state.crimsonScore
            ? 'INDIGO'
            : 'TIE';
      state.headline = 'Match ended — not enough players remaining to continue.';
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
      return;
    }

    // Auto-rebalance if one team emptied out so neither roster is ever 0
    if (state.crimsonOrder.length === 0 && state.indigoOrder.length > 1) {
      const moved = state.indigoOrder.pop()!;
      state.teams[moved] = 'CRIMSON';
      state.crimsonOrder.push(moved);
    } else if (state.indigoOrder.length === 0 && state.crimsonOrder.length > 1) {
      const moved = state.crimsonOrder.pop()!;
      state.teams[moved] = 'INDIGO';
      state.indigoOrder.push(moved);
    }

    // If the active Psychic left before giving a clue, deal a fresh spectrum to the next Psychic
    if (wasPsychic && state.phase === 'PSYCHIC_CLUE') {
      const card = pickSpectrumCard();
      state.leftLabel = card.leftLabel;
      state.rightLabel = card.rightLabel;
      state.targetCenter = card.targetCenter;
      state.clueText = null;
      state.dialPosition = 50;
      state.headline = `Psychic left — new Team ${state.activeTeam} Psychic is up with a fresh card!`;
      state.phaseEndsAt = this.nextDeadline('PSYCHIC_CLUE', state.conductorId);
    }
  }

  hasParticipantLeft(state: InternalWavelengthState, playerId: string): boolean {
    return state.leftPlayerIds.includes(playerId);
  }

  async handleAction(
    state: InternalWavelengthState,
    playerId: string,
    action: WavelengthAction
  ): Promise<InternalWavelengthState> {
    const psychicId = this.getCurrentPsychicId(state);
    const playerTeam = state.teams[playerId];
    if (!playerTeam) return state;

    if (action.type === 'SWITCH_TEAM' && state.phase === 'PSYCHIC_CLUE' && playerId !== psychicId) {
      const nextTeam: WavelengthTeam = playerTeam === 'CRIMSON' ? 'INDIGO' : 'CRIMSON';
      const currentTeamSize = Object.values(state.teams).filter((t) => t === playerTeam).length;
      if (currentTeamSize > 2) {
        state.teams[playerId] = nextTeam;
        state.crimsonOrder = Object.keys(state.teams).filter((id) => state.teams[id] === 'CRIMSON');
        state.indigoOrder = Object.keys(state.teams).filter((id) => state.teams[id] === 'INDIGO');
      }
      return state;
    }

    if (state.phase === 'PSYCHIC_CLUE' && action.type === 'SUBMIT_CLUE' && playerId === psychicId) {
      const clean = action.clue.trim().slice(0, 80);
      if (!clean) return state;
      state.clueText = clean;
      state.dialPosition = 50;
      state.phase = 'TEAM_DIAL';
      state.headline = `Team ${state.activeTeam}: argue on voice and set the needle!`;
      state.phaseEndsAt = this.nextDeadline('TEAM_DIAL', state.conductorId);
      return state;
    }

    // Allow Psychic to steer only if disconnects left them as the sole member of their team
    const activeTeamSize =
      state.activeTeam === 'CRIMSON' ? state.crimsonOrder.length : state.indigoOrder.length;
    if (
      state.phase === 'TEAM_DIAL' &&
      playerTeam === state.activeTeam &&
      (playerId !== psychicId || activeTeamSize === 1)
    ) {
      if (action.type === 'MOVE_DIAL') {
        state.dialPosition = Math.min(100, Math.max(0, Math.round(action.value)));
      } else if (action.type === 'LOCK_DIAL') {
        this.enterOpponentBet(state);
      }
      return state;
    }

    if (state.phase === 'OPPONENT_BET' && action.type === 'PLACE_BET' && playerTeam !== state.activeTeam) {
      state.opponentBet = action.side;
      if (state.phaseEndsAt) state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
      return state;
    }

    return state;
  }

  private enterOpponentBet(state: InternalWavelengthState): void {
    const oppTeam: WavelengthTeam = state.activeTeam === 'CRIMSON' ? 'INDIGO' : 'CRIMSON';
    state.opponentBet = null;
    state.phase = 'OPPONENT_BET';
    state.headline = `Team ${oppTeam}: is the true bullseye LEFT or RIGHT of ${state.dialPosition}?`;
    state.phaseEndsAt = this.nextDeadline('OPPONENT_BET', state.conductorId);
  }

  private scoreRound(state: InternalWavelengthState): void {
    const diff = Math.abs(state.dialPosition - state.targetCenter);
    const teamPoints = diff <= 4 ? 4 : diff <= 10 ? 3 : diff <= 17 ? 2 : 0;
    const exactHit = diff <= 4;
    let bonusPoint = false;

    if (!exactHit && state.opponentBet) {
      if (
        (state.opponentBet === 'LEFT' && state.targetCenter < state.dialPosition) ||
        (state.opponentBet === 'RIGHT' && state.targetCenter > state.dialPosition)
      ) {
        bonusPoint = true;
      }
    }

    if (state.activeTeam === 'CRIMSON') {
      state.crimsonScore += teamPoints;
      if (bonusPoint) state.indigoScore += 1;
    } else {
      state.indigoScore += teamPoints;
      if (bonusPoint) state.crimsonScore += 1;
    }

    state.lastPointsAwarded = { teamPoints, bonusPoint, exactHit };
    state.headline = exactHit
      ? `🎯 BULLSEYE (+4 PTS)! Target was ${state.targetCenter}!`
      : `Target was ${state.targetCenter} — Team ${state.activeTeam} scored +${teamPoints} pts${bonusPoint ? ' (+1 Steal Bonus!)' : ''}!`;
    state.phase = 'REVEAL_SCORE';
    state.phaseEndsAt = this.nextDeadline('REVEAL_SCORE', state.conductorId);
  }

  async onTimerExpire(state: InternalWavelengthState): Promise<InternalWavelengthState> {
    if (state.phase === 'PSYCHIC_CLUE') {
      if (!state.clueText) state.clueText = '(Voice Clue Given)';
      state.phase = 'TEAM_DIAL';
      state.headline = `Team ${state.activeTeam}: argue on voice and set the needle!`;
      state.phaseEndsAt = this.nextDeadline('TEAM_DIAL', state.conductorId);
      return state;
    }
    if (state.phase === 'TEAM_DIAL') {
      this.enterOpponentBet(state);
      return state;
    }
    if (state.phase === 'OPPONENT_BET') {
      this.scoreRound(state);
      return state;
    }
    if (state.phase === 'REVEAL_SCORE') {
      if (state.crimsonScore >= state.targetScore || state.indigoScore >= state.targetScore) {
        state.winner =
          state.crimsonScore > state.indigoScore
            ? 'CRIMSON'
            : state.indigoScore > state.crimsonScore
              ? 'INDIGO'
              : 'TIE';
        state.headline =
          state.winner === 'TIE' ? '🤝 Dead Heat Tie!' : `🏆 TEAM ${state.winner} WINS THE VIBE DIAL!`;
        state.phase = 'GAME_OVER';
        state.phaseEndsAt = null;
        return state;
      }

      if (state.activeTeam === 'CRIMSON') {
        state.crimsonPsychicIdx += 1;
        state.activeTeam = 'INDIGO';
      } else {
        state.indigoPsychicIdx += 1;
        state.activeTeam = 'CRIMSON';
        state.round += 1;
      }

      const card = pickSpectrumCard();
      state.leftLabel = card.leftLabel;
      state.rightLabel = card.rightLabel;
      state.targetCenter = card.targetCenter;
      state.clueText = null;
      state.dialPosition = 50;
      state.opponentBet = null;
      state.lastPointsAwarded = null;
      state.phase = 'PSYCHIC_CLUE';
      state.headline = `Team ${state.activeTeam} Psychic: give 1 clue for the new spectrum!`;
      state.phaseEndsAt = this.nextDeadline('PSYCHIC_CLUE', state.conductorId);
    }
    return state;
  }

  getPhaseSnapshot(state: InternalWavelengthState): GamePhaseSnapshot {
    const allIds = Object.keys(state.teams);
    if (state.conductorId) allIds.push(state.conductorId);

    const matrix: Record<string, VoicePermissions> = {};
    for (const id of allIds) {
      const others = allIds.filter((other) => other !== id);
      matrix[id] = { canSpeakTo: others, canHearFrom: others, isGhostChannel: false };
    }
    return {
      phaseName: state.phase,
      endsAt: state.phaseEndsAt,
      conductorMode: state.conductorId ? 'HUMAN' : 'SYSTEM',
      voiceMatrix: matrix,
      audioCue: `CUE_${state.phase}`,
    };
  }

  sanitizeForPlayer(state: InternalWavelengthState, viewerId: string): WavelengthClientView {
    const isConductor = viewerId === state.conductorId;
    const psychicId = this.getCurrentPsychicId(state);
    const canSeeTarget =
      isConductor || viewerId === psychicId || state.phase === 'REVEAL_SCORE' || state.phase === 'GAME_OVER';

    return {
      phase: state.phase,
      round: state.round,
      targetScore: state.targetScore,
      crimsonScore: state.crimsonScore,
      indigoScore: state.indigoScore,
      activeTeam: state.activeTeam,
      psychicId,
      leftLabel: state.leftLabel,
      rightLabel: state.rightLabel,
      clueText: state.clueText,
      targetCenter: canSeeTarget ? state.targetCenter : null,
      dialPosition: state.dialPosition,
      opponentBet: state.opponentBet,
      lastPointsAwarded: state.lastPointsAwarded,
      myTeam: isConductor ? 'CONDUCTOR' : (state.teams[viewerId] ?? 'CRIMSON'),
      players: Object.entries(state.teams).map(([id, team]) => ({ id, team })),
      headline: state.headline,
      winner: state.winner,
    };
  }

  private nextDeadline(phase: WavelengthPhase, conductorId: string | null): number | null {
    if (conductorId) return null;
    const ms = PHASE_MS[phase];
    return ms ? Date.now() + ms : null;
  }
}