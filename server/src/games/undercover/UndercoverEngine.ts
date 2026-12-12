import { randomInt } from 'node:crypto';
import {
  GamePhaseSnapshot,
  IGameEngine,
  UndercoverAction,
  UndercoverClientView,
  UndercoverPhase,
  UndercoverRole,
  UndercoverWinner,
  VoicePermissions,
} from '@nightfall/shared';
import { pickWordPair } from './wordBank.js';

interface UndercoverParticipant {
  id: string;
  role: UndercoverRole;
  word: string | null;
  isAlive: boolean;
}

export interface InternalUndercoverState {
  round: number;
  phase: UndercoverPhase;
  phaseEndsAt: number | null;
  conductorId: string | null;
  civilianWord: string;
  undercoverWord: string;
  participants: Record<string, UndercoverParticipant>;
  turnOrder: string[];
  turnIndex: number;
  votes: Record<string, string>;
  discussionSkips: Record<string, boolean>;
  headline: string | null;
  eliminatedPlayerId: string | null;
  eliminatedRole: UndercoverRole | null;
  mrWhitePlayerId: string | null;
  mrWhiteLastGuess: string | null;
  winner: UndercoverWinner;
}

const PHASE_MS: Record<UndercoverPhase, number | null> = {
  WORD_REVEAL: 10_000,
  CLUE_ROUND: 18_000,
  DISCUSSION: 65_000,
  VOTING: 30_000,
  MR_WHITE_GUESS: 20_000,
  ELIMINATION_REVEAL: 6_000,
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

function normalizeWord(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export class UndercoverEngine implements IGameEngine<InternalUndercoverState, UndercoverAction> {
  readonly gameId = 'undercover';
  readonly minPlayers = 4;
  readonly maxPlayers = 15;

  async initGame(
    playerIds: string[],
    conductorId: string | null
  ): Promise<InternalUndercoverState> {
    const count = playerIds.length;
    const undercoverCount = count >= 12 ? 3 : count >= 8 ? 2 : 1;
    const mrWhiteCount = count >= 5 ? 1 : 0;

    const roles: UndercoverRole[] = [
      ...Array<UndercoverRole>(undercoverCount).fill('UNDERCOVER'),
      ...Array<UndercoverRole>(mrWhiteCount).fill('MR_WHITE'),
    ];
    while (roles.length < count) {
      roles.push('CIVILIAN');
    }

    const shuffledRoles = shuffle(roles);
    const { civilianWord, undercoverWord } = pickWordPair();

    const participants: Record<string, UndercoverParticipant> = {};
    playerIds.forEach((id, idx) => {
      const role = shuffledRoles[idx];
      participants[id] = {
        id,
        role,
        word:
          role === 'CIVILIAN'
            ? civilianWord
            : role === 'UNDERCOVER'
              ? undercoverWord
              : null,
        isAlive: true,
      };
    });

    const turnOrder = shuffle(playerIds);

    return {
      round: 1,
      phase: 'WORD_REVEAL',
      phaseEndsAt: this.nextDeadline('WORD_REVEAL', conductorId),
      conductorId,
      civilianWord,
      undercoverWord,
      participants,
      turnOrder,
      turnIndex: 0,
      votes: {},
      discussionSkips: {},
      headline: 'Peek at your secret word—do NOT say it out loud!',
      eliminatedPlayerId: null,
      eliminatedRole: null,
      mrWhitePlayerId: null,
      mrWhiteLastGuess: null,
      winner: null,
    };
  }

  private getAliveTurnOrder(state: InternalUndercoverState): string[] {
    return state.turnOrder.filter((id) => state.participants[id]?.isAlive);
  }

  private getCurrentSpeakerId(state: InternalUndercoverState): string | null {
    if (state.phase !== 'CLUE_ROUND') return null;
    const aliveOrder = this.getAliveTurnOrder(state);
    if (aliveOrder.length === 0) return null;
    return aliveOrder[state.turnIndex % aliveOrder.length];
  }

  async handleAction(
    state: InternalUndercoverState,
    playerId: string,
    action: UndercoverAction
  ): Promise<InternalUndercoverState> {
    const isConductor = playerId === state.conductorId;
    const actor = state.participants[playerId];

    if (action.type === 'NEXT_SPEAKER' && state.phase === 'CLUE_ROUND') {
      const currentSpeaker = this.getCurrentSpeakerId(state);
      if (playerId === currentSpeaker || isConductor) {
        this.advanceClueTurn(state);
      }
      return state;
    }

    if (action.type === 'MR_WHITE_GUESS' && state.phase === 'MR_WHITE_GUESS') {
      if (playerId === state.mrWhitePlayerId) {
        this.resolveMrWhiteGuess(state, action.guess);
      }
      return state;
    }

    if (!actor || !actor.isAlive) return state;

    if (action.type === 'SKIP_DISCUSSION' && state.phase === 'DISCUSSION') {
      state.discussionSkips[playerId] = true;
      const aliveCount = Object.values(state.participants).filter((p) => p.isAlive).length;
      const skipCount = Object.values(state.participants).filter(
        (p) => p.isAlive && state.discussionSkips[p.id]
      ).length;
      if (skipCount > aliveCount / 2 && state.phaseEndsAt) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_000);
      }
    }

    if (action.type === 'CAST_VOTE' && state.phase === 'VOTING') {
      state.votes[playerId] = action.targetId;
      const alive = Object.values(state.participants).filter((p) => p.isAlive);
      if (alive.length > 0 && alive.every((p) => p.id in state.votes) && state.phaseEndsAt) {
        state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
      }
    }

    return state;
  }

  private advanceClueTurn(state: InternalUndercoverState): void {
    const aliveOrder = this.getAliveTurnOrder(state);
    if (state.turnIndex + 1 < aliveOrder.length) {
      state.turnIndex += 1;
      state.phaseEndsAt = this.nextDeadline('CLUE_ROUND', state.conductorId);
    } else {
      state.phase = 'DISCUSSION';
      state.discussionSkips = {};
      state.headline = 'Everyone gave a clue—debate who sounds sus!';
      state.phaseEndsAt = this.nextDeadline('DISCUSSION', state.conductorId);
    }
  }

  private resolveVoting(state: InternalUndercoverState): void {
    const tally: Record<string, number> = {};
    for (const targetId of Object.values(state.votes)) {
      tally[targetId] = (tally[targetId] ?? 0) + 1;
    }

    let topTarget: string | null = null;
    let topVotes = 0;
    let isTie = false;

    for (const [targetId, count] of Object.entries(tally)) {
      if (count > topVotes) {
        topVotes = count;
        topTarget = targetId;
        isTie = false;
      } else if (count === topVotes) {
        isTie = true;
      }
    }

    state.votes = {};

    if (!topTarget || topTarget === 'SKIP' || isTie || !state.participants[topTarget]) {
      state.eliminatedPlayerId = null;
      state.eliminatedRole = null;
      state.headline = 'Votes were split—nobody was eliminated this round!';
      state.phase = 'ELIMINATION_REVEAL';
      state.phaseEndsAt = this.nextDeadline('ELIMINATION_REVEAL', state.conductorId);
      return;
    }

    const victim = state.participants[topTarget];
    victim.isAlive = false;
    state.eliminatedPlayerId = victim.id;
    state.eliminatedRole = victim.role;

    if (victim.role === 'MR_WHITE') {
      state.mrWhitePlayerId = victim.id;
      state.mrWhiteLastGuess = null;
      state.headline = '🤍 MR. WHITE CAUGHT! They get 1 final shot to guess the secret word!';
      state.phase = 'MR_WHITE_GUESS';
      state.phaseEndsAt = this.nextDeadline('MR_WHITE_GUESS', state.conductorId);
      return;
    }

    state.headline =
      victim.role === 'UNDERCOVER'
        ? '🕵️ Bullseye! Town eliminated an Undercover agent!'
        : '😬 Oops! Town voted out an innocent Civilian!';
    state.phase = 'ELIMINATION_REVEAL';
    state.phaseEndsAt = this.nextDeadline('ELIMINATION_REVEAL', state.conductorId);
  }

  private resolveMrWhiteGuess(state: InternalUndercoverState, rawGuess: string): void {
    const cleanGuess = rawGuess.trim().slice(0, 60);
    state.mrWhiteLastGuess = cleanGuess || '(No guess)';

    if (cleanGuess && normalizeWord(cleanGuess) === normalizeWord(state.civilianWord)) {
      state.winner = 'MR_WHITE';
      state.headline = `🤍 CLUTCH STEAL! Mr. White guessed "${state.civilianWord}" and won!`;
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
      return;
    }

    state.headline = `❌ Mr. White guessed "${state.mrWhiteLastGuess}" — WRONG!`;
    const winner = this.evaluateWinner(state);
    if (winner) {
      state.winner = winner;
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
    } else {
      state.phase = 'ELIMINATION_REVEAL';
      state.phaseEndsAt = this.nextDeadline('ELIMINATION_REVEAL', state.conductorId);
    }
  }

  private evaluateWinner(state: InternalUndercoverState): UndercoverWinner {
    const alive = Object.values(state.participants).filter((p) => p.isAlive);
    const aliveCivilians = alive.filter((p) => p.role === 'CIVILIAN').length;
    const aliveUndercover = alive.filter((p) => p.role === 'UNDERCOVER').length;
    const aliveMrWhite = alive.filter((p) => p.role === 'MR_WHITE').length;

    if (aliveUndercover === 0 && aliveMrWhite === 0) {
      return 'CIVILIANS';
    }
    if (aliveUndercover + aliveMrWhite >= aliveCivilians) {
      return 'UNDERCOVER';
    }
    return null;
  }

  async onTimerExpire(state: InternalUndercoverState): Promise<InternalUndercoverState> {
    if (state.phase === 'WORD_REVEAL') {
      state.phase = 'CLUE_ROUND';
      state.turnIndex = 0;
      state.headline = 'Give a 1-sentence voice clue without saying your word!';
      state.phaseEndsAt = this.nextDeadline('CLUE_ROUND', state.conductorId);
      return state;
    }

    if (state.phase === 'CLUE_ROUND') {
      this.advanceClueTurn(state);
      return state;
    }

    if (state.phase === 'DISCUSSION') {
      state.phase = 'VOTING';
      state.votes = {};
      state.headline = 'Vote out who you think is Undercover or Mr. White!';
      state.phaseEndsAt = this.nextDeadline('VOTING', state.conductorId);
      return state;
    }

    if (state.phase === 'VOTING') {
      this.resolveVoting(state);
      return state;
    }

    if (state.phase === 'MR_WHITE_GUESS') {
      this.resolveMrWhiteGuess(state, '');
      return state;
    }

    if (state.phase === 'ELIMINATION_REVEAL') {
      const winner = this.evaluateWinner(state);
      if (winner) {
        state.winner = winner;
        state.headline =
          winner === 'CIVILIANS'
            ? '🎉 Civilians Exposed All Imposters!'
            : '🕵️ Undercover Outnumbered the Town!';
        state.phase = 'GAME_OVER';
        state.phaseEndsAt = null;
        return state;
      }

      state.round += 1;
      state.turnIndex = 0;
      state.eliminatedPlayerId = null;
      state.eliminatedRole = null;
      state.phase = 'CLUE_ROUND';
      state.headline = `Round ${state.round}: Give a fresh clue!`;
      state.phaseEndsAt = this.nextDeadline('CLUE_ROUND', state.conductorId);
      return state;
    }

    return state;
  }

  getPhaseSnapshot(state: InternalUndercoverState): GamePhaseSnapshot {
    const allIds = Object.keys(state.participants);
    if (state.conductorId) allIds.push(state.conductorId);

    const aliveIds = Object.values(state.participants)
      .filter((p) => p.isAlive)
      .map((p) => p.id);
    if (state.conductorId) aliveIds.push(state.conductorId);

    const deadIds = Object.values(state.participants)
      .filter((p) => !p.isAlive)
      .map((p) => p.id);

    const activeSpeakerId = this.getCurrentSpeakerId(state);
    const matrix: Record<string, VoicePermissions> = {};

    for (const id of allIds) {
      const isConductor = id === state.conductorId;
      const participant = state.participants[id];
      const isGhost = !isConductor && Boolean(participant && !participant.isAlive);

      if (isGhost) {
        matrix[id] = {
          canSpeakTo: deadIds.filter((d) => d !== id),
          canHearFrom: Array.from(new Set([...aliveIds, ...deadIds.filter((d) => d !== id)])),
          isGhostChannel: true,
        };
        continue;
      }

      if (state.phase === 'WORD_REVEAL') {
        matrix[id] = {
          canSpeakTo: isConductor ? aliveIds.filter((a) => a !== id) : [],
          canHearFrom: aliveIds.filter((a) => a !== id),
          isGhostChannel: false,
        };
        continue;
      }

      if (state.phase === 'CLUE_ROUND' && activeSpeakerId) {
        const canTalk = isConductor || id === activeSpeakerId;
        matrix[id] = {
          canSpeakTo: canTalk ? aliveIds.filter((a) => a !== id) : [],
          canHearFrom: aliveIds.filter((a) => a !== id),
          isGhostChannel: false,
        };
      } else {
        matrix[id] = {
          canSpeakTo: aliveIds.filter((a) => a !== id),
          canHearFrom: aliveIds.filter((a) => a !== id),
          isGhostChannel: false,
        };
      }
    }

    return {
      phaseName: state.phase,
      endsAt: state.phaseEndsAt,
      conductorMode: state.conductorId ? 'HUMAN' : 'SYSTEM',
      voiceMatrix: matrix,
      audioCue: `CUE_${state.phase}`,
    };
  }

  sanitizeForPlayer(state: InternalUndercoverState, viewerId: string): UndercoverClientView {
    const viewer = state.participants[viewerId];
    const isConductor = viewerId === state.conductorId;
    const revealAll = isConductor || state.phase === 'GAME_OVER';
    const aliveList = Object.values(state.participants).filter((p) => p.isAlive);

    const voteCounts: Record<string, number> = {};
    Object.values(state.votes).forEach((t) => {
      if (t) voteCounts[t] = (voteCounts[t] ?? 0) + 1;
    });

    return {
      phase: state.phase,
      round: state.round,
      myRole: isConductor ? 'CONDUCTOR' : (viewer?.role ?? 'CIVILIAN'),
      isAlive: isConductor ? true : (viewer?.isAlive ?? false),
      myWord: viewer?.word ?? null,
      currentSpeakerId: this.getCurrentSpeakerId(state),
      speakerOrder: this.getAliveTurnOrder(state),
      players: Object.values(state.participants).map((p) => ({
        id: p.id,
        isAlive: p.isAlive,
        role: revealAll || !p.isAlive ? p.role : 'UNKNOWN',
        secretWord: revealAll ? p.word : null,
        votesReceived: voteCounts[p.id] ?? 0,
        hasVoted: p.id in state.votes,
      })),
      selectedVoteTargetId: state.votes[viewerId] ?? null,
      hasVotedToday: viewerId in state.votes,
      discussionSkipCount: aliveList.filter((p) => state.discussionSkips[p.id]).length,
      aliveCount: aliveList.length,
      hasSkippedDiscussion: Boolean(state.discussionSkips[viewerId]),
      headline: state.headline,
      eliminatedPlayerId: state.eliminatedPlayerId,
      eliminatedRole: state.eliminatedRole,
      mrWhitePlayerId: state.mrWhitePlayerId,
      mrWhiteLastGuess: state.mrWhiteLastGuess,
      civilianWordReveal: revealAll ? state.civilianWord : null,
      undercoverWordReveal: revealAll ? state.undercoverWord : null,
      winner: state.winner,
    };
  }

  private nextDeadline(phase: UndercoverPhase, conductorId: string | null): number | null {
    if (conductorId) return null;
    const ms = PHASE_MS[phase];
    return ms ? Date.now() + ms : null;
  }
}