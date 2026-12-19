import { randomInt } from 'node:crypto';
import {
  DuoChallenge,
  DuoGameId,
  DuoMatchView,
  DuoSpaceSnapshot,
  OtherSpaceDuelSummary,
  Player,
  SubRoomBooth,
} from '@nightfall/shared';
import { DuoRegistry } from '../duo/DuoRegistry.js';
import { IDuoGameEngine } from '../duo/IDuoGameEngine.js';

interface ActiveDuoMatch {
  id: string;
  gameId: DuoGameId;
  spaceId: string;
  engine: IDuoGameEngine;
  players: [Player, Player];
  state: unknown;
}

const CHALLENGE_TTL_MS = 35_000;

export class RoomDuoManager {
  private readonly matchesBySpace = new Map<string, ActiveDuoMatch>();
  private readonly timersBySpace = new Map<string, NodeJS.Timeout>();
  private challenges: DuoChallenge[] = [];

  constructor(
    private readonly registry: DuoRegistry,
    private readonly onAsyncUpdate?: () => void
  ) {}

  private clearTimer(spaceId: string): void {
    const existing = this.timersBySpace.get(spaceId);
    if (existing) {
      clearTimeout(existing);
      this.timersBySpace.delete(spaceId);
    }
  }

  private scheduleTimer(spaceId: string): void {
    this.clearTimer(spaceId);
    const match = this.matchesBySpace.get(spaceId);
    if (!match?.engine.getNextTimeoutMs || !match.engine.handleTimeout) return;

    const delay = match.engine.getNextTimeoutMs(match.state);
    if (delay === null) return;

    const timer = setTimeout(() => {
      this.timersBySpace.delete(spaceId);
      const current = this.matchesBySpace.get(spaceId);
      if (!current || current.id !== match.id) return;
      const changed = current.engine.handleTimeout?.(current.state);
      if (changed) {
        this.scheduleTimer(spaceId);
        this.onAsyncUpdate?.();
      }
    }, Math.max(50, delay));
    this.timersBySpace.set(spaceId, timer);
  }

  private pruneExpiredChallenges(): void {
    const now = Date.now();
    this.challenges = this.challenges.filter((c) => c.expiresAt > now);
  }

  createChallenge(
    from: Player,
    to: Player,
    gameId: DuoGameId,
    privateBooth = false
  ): { ok: boolean; error?: string; challenge?: DuoChallenge } {
    this.pruneExpiredChallenges();
    if (from.id === to.id) return { ok: false, error: 'You cannot duel yourself!' };
    if (!this.registry.get(gameId)) return { ok: false, error: 'That Duo game is unavailable.' };

    this.challenges = this.challenges.filter((c) => c.fromId !== from.id);

    const now = Date.now();
    const challenge: DuoChallenge = {
      id: `chl-${now.toString(36)}-${randomInt(10, 99)}`,
      gameId,
      fromId: from.id,
      fromName: from.name,
      toId: to.id,
      toName: to.name,
      privateBooth: Boolean(privateBooth),
      createdAt: now,
      expiresAt: now + CHALLENGE_TTL_MS,
    };
    this.challenges.push(challenge);
    return { ok: true, challenge };
  }

  cancelChallenge(requesterId: string, challengeId: string): boolean {
    const before = this.challenges.length;
    this.challenges = this.challenges.filter(
      (c) => !(c.id === challengeId && (c.fromId === requesterId || c.toId === requesterId))
    );
    return this.challenges.length !== before;
  }

  respondChallenge(
    responderId: string,
    challengeId: string,
    accept: boolean,
    players: Player[],
    getSpaceOf: (pid: string) => string,
    spawnPrivateBooth: (p1: Player, p2: Player, label: string) => { ok: boolean; spaceId?: string; error?: string }
  ): { ok: boolean; started?: boolean; voiceChanged?: boolean; error?: string } {
    this.pruneExpiredChallenges();
    const idx = this.challenges.findIndex((c) => c.id === challengeId && c.toId === responderId);
    if (idx === -1) return { ok: false, error: 'Challenge expired or already closed.' };

    const [challenge] = this.challenges.splice(idx, 1);
    if (!accept) return { ok: true, started: false };

    const challenger = players.find((p) => p.id === challenge.fromId && p.isConnected);
    const responder = players.find((p) => p.id === challenge.toId && p.isConnected);
    const engine = this.registry.get(challenge.gameId);
    if (!challenger || !responder || !engine) {
      return { ok: false, error: 'Opponent is no longer available.' };
    }

    let targetSpaceId = getSpaceOf(challenger.id);
    let voiceChanged = false;

    if (challenge.privateBooth) {
      const res = spawnPrivateBooth(challenger, responder, `⚔️ ${engine.title}`);
      if (res.ok && res.spaceId) {
        targetSpaceId = res.spaceId;
        voiceChanged = true;
      }
    }

    this.removeMatchesInvolving(challenger.id);
    this.removeMatchesInvolving(responder.id);
    this.clearTimer(targetSpaceId);
    this.matchesBySpace.delete(targetSpaceId);

    const duoPlayers: [Player, Player] = [challenger, responder];
    this.matchesBySpace.set(targetSpaceId, {
      id: `duo-${Date.now().toString(36)}-${randomInt(10, 99)}`,
      gameId: challenge.gameId,
      spaceId: targetSpaceId,
      engine,
      players: duoPlayers,
      state: engine.initMatch(duoPlayers),
    });
    this.scheduleTimer(targetSpaceId);

    return { ok: true, started: true, voiceChanged };
  }

  handleAction(playerId: string, action: unknown): boolean {
    const match = this.findMatchByPlayer(playerId);
    if (!match) return false;
    const changed = match.engine.handleAction(match.state, playerId, action);
    if (changed) this.scheduleTimer(match.spaceId);
    return changed;
  }

  rematch(playerId: string): boolean {
    const match = this.findMatchByPlayer(playerId);
    if (!match) return false;
    const swapped: [Player, Player] = [match.players[1], match.players[0]];
    match.players = swapped;
    match.id = `duo-${Date.now().toString(36)}-${randomInt(10, 99)}`;
    match.state = match.engine.initMatch(swapped);
    this.scheduleTimer(match.spaceId);
    return true;
  }

  challengeWinner(
    spectator: Player,
    spaceId: string
  ): { ok: boolean; error?: string; challenge?: DuoChallenge } {
    const match = this.matchesBySpace.get(spaceId);
    if (!match) return { ok: false, error: 'No finished table in this space.' };
    const snap = match.engine.sanitizeForViewer(match.state, spectator.id);
    if (snap.status !== 'FINISHED') return { ok: false, error: 'Wait for this duel to finish!' };

    const winner =
      match.players.find((p) => p.id === snap.winnerId) ?? match.players[0];
    if (winner.id === spectator.id) return { ok: false, error: 'You are already the reigning champ!' };
    return this.createChallenge(spectator, winner, match.gameId, false);
  }

  leaveMatch(playerId: string): boolean {
    return this.removeMatchesInvolving(playerId);
  }

  handlePlayerSpaceChange(playerId: string, newSpaceId: string): boolean {
    const match = this.findMatchByPlayer(playerId);
    if (match && match.spaceId !== newSpaceId) {
      this.clearTimer(match.spaceId);
      this.matchesBySpace.delete(match.spaceId);
      return true;
    }
    return false;
  }

  handlePlayerRemoved(playerId: string): boolean {
    const prevChallenges = this.challenges.length;
    this.challenges = this.challenges.filter((c) => c.fromId !== playerId && c.toId !== playerId);
    const removedMatch = this.removeMatchesInvolving(playerId);
    return removedMatch || this.challenges.length !== prevChallenges;
  }

  clearAll(): void {
    for (const spaceId of this.timersBySpace.keys()) this.clearTimer(spaceId);
    this.matchesBySpace.clear();
    this.challenges = [];
  }

  buildSnapshotForPlayer(
    playerId: string,
    mySpaceId: string,
    booths: SubRoomBooth[]
  ): DuoSpaceSnapshot {
    this.pruneExpiredChallenges();

    const active = this.matchesBySpace.get(mySpaceId);
    let activeMatch: DuoMatchView | null = null;
    if (active) {
      const sanitized = active.engine.sanitizeForViewer(active.state, playerId);
      activeMatch = {
        id: active.id,
        gameId: active.gameId,
        spaceId: active.spaceId,
        players: [
          { id: active.players[0].id, name: active.players[0].name, score: sanitized.scores[0] },
          { id: active.players[1].id, name: active.players[1].name, score: sanitized.scores[1] },
        ],
        status: sanitized.status,
        winnerId: sanitized.winnerId,
        coOpWin: sanitized.coOpWin,
        draw: sanitized.draw,
        headline: sanitized.headline,
        view: sanitized.view,
      };
    }

    const otherSpaceMatches: OtherSpaceDuelSummary[] = [];
    for (const [spaceId, m] of this.matchesBySpace.entries()) {
      if (spaceId === mySpaceId) continue;
      const spaceName =
        spaceId === 'MAIN'
          ? 'Main Lounge'
          : booths.find((b) => b.id === spaceId)?.name ?? 'Side Booth';
      otherSpaceMatches.push({
        spaceId,
        spaceName,
        gameId: m.gameId,
        playerNames: [m.players[0].name, m.players[1].name],
      });
    }

    return {
      activeMatch,
      incomingChallenges: this.challenges.filter((c) => c.toId === playerId),
      outgoingChallenge: this.challenges.find((c) => c.fromId === playerId) ?? null,
      otherSpaceMatches,
    };
  }

  private findMatchByPlayer(playerId: string): ActiveDuoMatch | undefined {
    for (const m of this.matchesBySpace.values()) {
      if (m.players[0].id === playerId || m.players[1].id === playerId) return m;
    }
    return undefined;
  }

  private removeMatchesInvolving(playerId: string): boolean {
    let removed = false;
    for (const [spaceId, m] of this.matchesBySpace.entries()) {
      if (m.players[0].id === playerId || m.players[1].id === playerId) {
        this.clearTimer(spaceId);
        this.matchesBySpace.delete(spaceId);
        removed = true;
      }
    }
    return removed;
  }
}