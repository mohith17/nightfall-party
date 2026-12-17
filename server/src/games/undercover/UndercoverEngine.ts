import {
  GamePhaseSnapshot,
  IGameEngine,
  UndercoverAction,
  UndercoverClientView,
  UndercoverRole,
} from '@nightfall/shared';
import { pickWordPair } from './wordBank.js';
import {
  buildUndercoverVoiceMatrix,
  evaluateUndercoverWinner,
  InternalUndercoverState,
  nextUndercoverDeadline,
  normalizeWord,
  shuffleList,
  UndercoverParticipant,
} from './undercoverHelpers.js';

export type { InternalUndercoverState };

export class UndercoverEngine implements IGameEngine<InternalUndercoverState, UndercoverAction> {
  readonly gameId = 'undercover';
  readonly minPlayers = 4;
  readonly maxPlayers = 15;

  async initGame(playerIds: string[], conductorId: string | null): Promise<InternalUndercoverState> {
    const count = playerIds.length;
    const undercoverCount = count >= 12 ? 3 : count >= 8 ? 2 : 1;
    const mrWhiteCount = count >= 5 ? 1 : 0;

    const roles: UndercoverRole[] = [
      ...Array<UndercoverRole>(undercoverCount).fill('UNDERCOVER'),
      ...Array<UndercoverRole>(mrWhiteCount).fill('MR_WHITE'),
    ];
    while (roles.length < count) roles.push('CIVILIAN');

    const shuffledRoles = shuffleList(roles);
    const { civilianWord, undercoverWord } = pickWordPair();
    const participants: Record<string, UndercoverParticipant> = {};

    playerIds.forEach((id, idx) => {
      const role = shuffledRoles[idx];
      participants[id] = {
        id,
        role,
        word: role === 'CIVILIAN' ? civilianWord : role === 'UNDERCOVER' ? undercoverWord : null,
        isAlive: true,
        leftGame: false,
      };
    });

    return {
      round: 1,
      phase: 'WORD_REVEAL',
      phaseEndsAt: nextUndercoverDeadline('WORD_REVEAL', conductorId),
      conductorId,
      civilianWord,
      undercoverWord,
      participants,
      turnOrder: shuffleList(playerIds),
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

  onPlayerLeave(state: InternalUndercoverState, playerId: string): void {
    if (state.phase === 'GAME_OVER') return;

    if (playerId === state.conductorId) {
      state.conductorId = null;
      state.phaseEndsAt = nextUndercoverDeadline(state.phase, null);
      return;
    }

    const leaver = state.participants[playerId];
    if (!leaver || leaver.leftGame) return;

    const aliveBefore = this.getAliveTurnOrder(state);
    const speakerIdxBefore = aliveBefore.indexOf(playerId);

    leaver.leftGame = true;
    leaver.isAlive = false;
    delete state.votes[playerId];
    delete state.discussionSkips[playerId];

    // If Mr. White leaves during their final guess, resolve immediately as a miss
    if (state.phase === 'MR_WHITE_GUESS' && state.mrWhitePlayerId === playerId) {
      this.resolveMrWhiteGuess(state, '');
      return;
    }

    const winner = evaluateUndercoverWinner(state);
    if (winner) {
      state.winner = winner;
      state.headline =
        winner === 'CIVILIANS'
          ? '🎉 Imposters left the match — Civilians win!'
          : '🕵️ Undercover outnumbered the remaining town!';
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
      return;
    }

    // Keep speaker rotation accurate if someone leaves during Clue Round
    if (state.phase === 'CLUE_ROUND' && speakerIdxBefore !== -1) {
      const aliveAfter = this.getAliveTurnOrder(state);
      if (speakerIdxBefore < state.turnIndex) {
        state.turnIndex = Math.max(0, state.turnIndex - 1);
      } else if (speakerIdxBefore === state.turnIndex) {
        if (state.turnIndex >= aliveAfter.length) {
          state.phase = 'DISCUSSION';
          state.discussionSkips = {};
          state.headline = 'Clue circle complete — debate who sounds sus!';
          state.phaseEndsAt = nextUndercoverDeadline('DISCUSSION', state.conductorId);
        } else {
          state.phaseEndsAt = nextUndercoverDeadline('CLUE_ROUND', state.conductorId);
        }
      }
    }

    const aliveNow = Object.values(state.participants).filter((p) => p.isAlive);
    if (state.phase === 'VOTING' && aliveNow.every((p) => p.id in state.votes) && state.phaseEndsAt) {
      state.phaseEndsAt = Math.min(state.phaseEndsAt, Date.now() + 1_200);
    }
  }

  hasParticipantLeft(state: InternalUndercoverState, playerId: string): boolean {
    return Boolean(state.participants[playerId]?.leftGame);
  }

  async handleAction(
    state: InternalUndercoverState,
    playerId: string,
    action: UndercoverAction
  ): Promise<InternalUndercoverState> {
    const isConductor = playerId === state.conductorId;
    const actor = state.participants[playerId];

    if (action.type === 'NEXT_SPEAKER' && state.phase === 'CLUE_ROUND') {
      if (playerId === this.getCurrentSpeakerId(state) || isConductor) {
        this.advanceClueTurn(state);
      }
      return state;
    }

    if (action.type === 'MR_WHITE_GUESS' && state.phase === 'MR_WHITE_GUESS') {
      if (playerId === state.mrWhitePlayerId) this.resolveMrWhiteGuess(state, action.guess);
      return state;
    }

    if (!actor || !actor.isAlive) return state;

    if (action.type === 'SKIP_DISCUSSION' && state.phase === 'DISCUSSION') {
      state.discussionSkips[playerId] = true;
      const alive = Object.values(state.participants).filter((p) => p.isAlive);
      const skips = alive.filter((p) => state.discussionSkips[p.id]).length;
      if (skips > alive.length / 2 && state.phaseEndsAt) {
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
      state.phaseEndsAt = nextUndercoverDeadline('CLUE_ROUND', state.conductorId);
    } else {
      state.phase = 'DISCUSSION';
      state.discussionSkips = {};
      state.headline = 'Everyone gave a clue—debate who sounds sus!';
      state.phaseEndsAt = nextUndercoverDeadline('DISCUSSION', state.conductorId);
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
      state.phaseEndsAt = nextUndercoverDeadline('ELIMINATION_REVEAL', state.conductorId);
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
      state.phaseEndsAt = nextUndercoverDeadline('MR_WHITE_GUESS', state.conductorId);
      return;
    }

    state.headline =
      victim.role === 'UNDERCOVER'
        ? '🕵️ Bullseye! Town eliminated an Undercover agent!'
        : '😬 Oops! Town voted out an innocent Civilian!';
    state.phase = 'ELIMINATION_REVEAL';
    state.phaseEndsAt = nextUndercoverDeadline('ELIMINATION_REVEAL', state.conductorId);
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
    const winner = evaluateUndercoverWinner(state);
    if (winner) {
      state.winner = winner;
      state.phase = 'GAME_OVER';
      state.phaseEndsAt = null;
    } else {
      state.phase = 'ELIMINATION_REVEAL';
      state.phaseEndsAt = nextUndercoverDeadline('ELIMINATION_REVEAL', state.conductorId);
    }
  }

  async onTimerExpire(state: InternalUndercoverState): Promise<InternalUndercoverState> {
    if (state.phase === 'WORD_REVEAL') {
      state.phase = 'CLUE_ROUND';
      state.turnIndex = 0;
      state.headline = 'Give a 1-sentence voice clue without saying your word!';
      state.phaseEndsAt = nextUndercoverDeadline('CLUE_ROUND', state.conductorId);
    } else if (state.phase === 'CLUE_ROUND') {
      this.advanceClueTurn(state);
    } else if (state.phase === 'DISCUSSION') {
      state.phase = 'VOTING';
      state.votes = {};
      state.headline = 'Vote out who you think is Undercover or Mr. White!';
      state.phaseEndsAt = nextUndercoverDeadline('VOTING', state.conductorId);
    } else if (state.phase === 'VOTING') {
      this.resolveVoting(state);
    } else if (state.phase === 'MR_WHITE_GUESS') {
      this.resolveMrWhiteGuess(state, '');
    } else if (state.phase === 'ELIMINATION_REVEAL') {
      const winner = evaluateUndercoverWinner(state);
      if (winner) {
        state.winner = winner;
        state.headline =
          winner === 'CIVILIANS'
            ? '🎉 Civilians Exposed All Imposters!'
            : '🕵️ Undercover Outnumbered the Town!';
        state.phase = 'GAME_OVER';
        state.phaseEndsAt = null;
      } else {
        state.round += 1;
        state.turnIndex = 0;
        state.eliminatedPlayerId = null;
        state.eliminatedRole = null;
        state.phase = 'CLUE_ROUND';
        state.headline = `Round ${state.round}: Give a fresh clue!`;
        state.phaseEndsAt = nextUndercoverDeadline('CLUE_ROUND', state.conductorId);
      }
    }
    return state;
  }

  getPhaseSnapshot(state: InternalUndercoverState): GamePhaseSnapshot {
    return {
      phaseName: state.phase,
      endsAt: state.phaseEndsAt,
      conductorMode: state.conductorId ? 'HUMAN' : 'SYSTEM',
      voiceMatrix: buildUndercoverVoiceMatrix(state, this.getCurrentSpeakerId(state)),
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
}