import { Server } from 'socket.io';
import {
  ChaosMutatorId,
  ChaosStateSnapshot,
  ClientToServerEvents,
  IGameEngine,
  PartyStateSnapshot,
  Player,
  ServerToClientEvents,
  SoundCueId,
  VoicePermissions,
  MatchRecapPayload,
} from '@nightfall/shared';
import { buildMatchRecapPayload } from './MatchRecapBuilder.js';

export class RoomPartyManager {
  public chaosMutator: ChaosMutatorId = 'NONE';
  private recapSentForCurrentGame = false;
  private susVotes = new Map<string, Set<string>>();
  private totalSusReceived = new Map<string, number>();
  private speakingMs = new Map<string, number>();
  private ghostOmenVotes = new Map<string, string>();
  private ghostHauntUsedThisPhase = false;
  private soundCooldowns = new Map<string, number>();
  private anonWhisperUsed = new Set<string>();
  private spotlightIndex = 0;
  private spotlightEndsAt: number | null = null;
  private spotlightTimer: NodeJS.Timeout | null = null;

  resetForNewMatch(): void {
    this.recapSentForCurrentGame = false;
    this.susVotes.clear();
    this.totalSusReceived.clear();
    this.speakingMs.clear();
    this.ghostOmenVotes.clear();
    this.ghostHauntUsedThisPhase = false;
    this.anonWhisperUsed.clear();
    this.stopSpotlightCycle();
  }

  onPhaseTransition(phaseName: string, onTick: () => void): void {
    this.susVotes.clear();
    this.ghostOmenVotes.clear();
    this.ghostHauntUsedThisPhase = false;
    if (phaseName === 'DAY_DEBATE') {
      this.startSpotlightCycle(onTick);
    } else {
      this.stopSpotlightCycle();
    }
  }

  removePlayer(playerId: string): void {
    this.susVotes.delete(playerId);
    this.ghostOmenVotes.delete(playerId);
  }

  getSpotlightPlayerId(inGame: boolean, phaseName: string, aliveIds: string[]): string | null {
    if (this.chaosMutator !== 'PASS_THE_MIC' || !inGame || phaseName !== 'DAY_DEBATE') {
      return null;
    }
    if (aliveIds.length === 0) return null;
    return aliveIds[this.spotlightIndex % aliveIds.length];
  }

  private startSpotlightCycle(onTick: () => void): void {
    this.stopSpotlightCycle();
    if (this.chaosMutator !== 'PASS_THE_MIC') return;
    this.spotlightIndex = 0;
    this.spotlightEndsAt = Date.now() + 15_000;
    this.spotlightTimer = setInterval(() => {
      this.spotlightIndex += 1;
      this.spotlightEndsAt = Date.now() + 15_000;
      onTick();
    }, 15_000);
  }

  stopSpotlightCycle(): void {
    if (this.spotlightTimer) {
      clearInterval(this.spotlightTimer);
      this.spotlightTimer = null;
    }
    this.spotlightEndsAt = null;
  }

  buildPartySnapshot(): PartyStateSnapshot {
    const susVotesObj: Record<string, string[]> = {};
    for (const [targetId, accusers] of this.susVotes.entries()) {
      if (accusers.size > 0) susVotesObj[targetId] = Array.from(accusers);
    }
    return {
      susVotes: susVotesObj,
      ghostOmenVotes: Object.fromEntries(this.ghostOmenVotes.entries()),
      ghostHauntUsed: this.ghostHauntUsedThisPhase,
    };
  }

  buildChaosSnapshot(spotlightPlayerId: string | null): ChaosStateSnapshot {
    return {
      activeMutator: this.chaosMutator,
      spotlightPlayerId,
      spotlightEndsAt: this.spotlightEndsAt,
      anonWhisperUsedBy: Array.from(this.anonWhisperUsed),
    };
  }

  consumeAnonymousWhisper(playerId: string, rawText: string): string | null {
    if (this.chaosMutator !== 'ANONYMOUS_WHISPER' || this.anonWhisperUsed.has(playerId)) {
      return null;
    }
    const text = rawText.trim().slice(0, 160);
    if (!text) return null;
    this.anonWhisperUsed.add(playerId);
    return text;
  }

  recordSpeaking(playerId: string, deltaMs: number): void {
    const safeDelta = Math.min(Math.max(0, deltaMs), 10_000);
    this.speakingMs.set(playerId, (this.speakingMs.get(playerId) ?? 0) + safeDelta);
  }

  sendReaction(
    io: Server<ClientToServerEvents, ServerToClientEvents>,
    players: Player[],
    sender: Player,
    rawEmoji: string
  ): void {
    const allowed = new Set(['🧢', '👀', '💀', '🚨', '👏', '🔥', '😂', '🤡']);
    if (!allowed.has(rawEmoji)) return;
    for (const p of players) {
      io.to(p.id).emit('party:reaction', {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderName: sender.name,
        emoji: rawEmoji,
      });
    }
  }

  triggerSoundCue(
    io: Server<ClientToServerEvents, ServerToClientEvents>,
    players: Player[],
    sender: Player,
    cue: SoundCueId
  ): void {
    const now = Date.now();
    if (now - (this.soundCooldowns.get(sender.id) ?? 0) < 2500) return;
    this.soundCooldowns.set(sender.id, now);
    for (const p of players) {
      io.to(p.id).emit('party:soundCue', { senderName: sender.name, cue });
    }
  }

  toggleSus(requesterId: string, targetId: string): void {
    const set = this.susVotes.get(targetId) ?? new Set<string>();
    if (set.has(requesterId)) {
      set.delete(requesterId);
    } else {
      set.add(requesterId);
      this.totalSusReceived.set(targetId, (this.totalSusReceived.get(targetId) ?? 0) + 1);
    }
    this.susVotes.set(targetId, set);
  }

  voteGhostOmen(
    io: Server<ClientToServerEvents, ServerToClientEvents>,
    players: Player[],
    voiceMatrix: Record<string, VoicePermissions>,
    ghostId: string,
    omen: string
  ): boolean {
    if (this.ghostHauntUsedThisPhase || !voiceMatrix[ghostId]?.isGhostChannel) return false;
    if (!new Set(['BETRAYAL', 'LIAR', 'WATCH OUT', 'INNOCENT']).has(omen)) return false;

    this.ghostOmenVotes.set(ghostId, omen);
    const totalGhosts = Object.values(voiceMatrix).filter((v) => v.isGhostChannel).length;
    const needed = Math.max(1, Math.ceil(totalGhosts / 2));

    const counts = new Map<string, number>();
    for (const v of this.ghostOmenVotes.values()) {
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }

    for (const [chosenOmen, count] of counts.entries()) {
      if (count >= needed) {
        this.ghostHauntUsedThisPhase = true;
        for (const p of players) {
          io.to(p.id).emit('party:ghostOmen', { omen: chosenOmen, castByCount: count });
        }
        break;
      }
    }
    return true;
  }

  emitRecapIfNeeded(
    io: Server<ClientToServerEvents, ServerToClientEvents>,
    gameId: string,
    players: Player[],
    engine: IGameEngine,
    gameState: unknown
  ): MatchRecapPayload | null {
    if (this.recapSentForCurrentGame || !gameState) return null;
    this.recapSentForCurrentGame = true;

    const activePlayers = players.filter((p) => !p.inWaitingLounge);
    const payload = buildMatchRecapPayload(
      gameId,
      activePlayers,
      engine,
      gameState,
      this.totalSusReceived,
      this.speakingMs
    );
    for (const p of players) {
      io.to(p.id).emit('party:recap', payload);
    }
    return payload;
  }
}