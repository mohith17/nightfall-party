import { randomInt } from 'node:crypto';
import {
  IcebreakerCard,
  IcebreakerMood,
  JukeboxState,
  LoungeStateSnapshot,
  Player,
  SubRoomBooth,
} from '@nightfall/shared';
import { extractYouTubeVideoId, ICEBREAKER_DECKS } from './loungeDecks.js';

const MAX_BOOTHS_PER_ROOM = 4;

export class RoomLoungeManager {
  private booths: SubRoomBooth[] = [];
  private playerSpaces = new Map<string, string>(); // playerId -> 'MAIN' or booth.id
  private jukebox: JukeboxState = {
    videoId: null,
    title: '',
    isPlaying: false,
    startedAt: 0,
    pausedAtSec: 0,
    addedBy: '',
  };
  private currentIcebreaker: IcebreakerCard | null = null;
  private recentPromptIndices: Record<IcebreakerMood, number[]> = {
    CHILL: [],
    SPICY: [],
    CHAOS: [],
  };

  ensurePlayerInMain(playerId: string): void {
    if (!this.playerSpaces.has(playerId)) {
      this.playerSpaces.set(playerId, 'MAIN');
    }
  }

  removePlayer(playerId: string): void {
    this.playerSpaces.delete(playerId);
  }

  // Called when a match begins: brings everyone back to Main Lounge and pauses Jukebox
  resetForGameStart(players: Player[]): void {
    for (const p of players) {
      this.playerSpaces.set(p.id, 'MAIN');
    }
    this.booths = [];
    if (this.jukebox.isPlaying) {
      this.togglePlayback(false);
    }
  }

  createBooth(creator: Player, rawName: string): { ok: boolean; error?: string; booth?: SubRoomBooth } {
    if (this.booths.length >= MAX_BOOTHS_PER_ROOM) {
      return { ok: false, error: `Max ${MAX_BOOTHS_PER_ROOM} side booths open at once.` };
    }
    const cleanName = rawName.trim().slice(0, 22) || `Booth ${this.booths.length + 1}`;
    const booth: SubRoomBooth = {
      id: `booth-${Date.now().toString(36)}-${randomInt(10, 99)}`,
      name: cleanName,
      createdBy: creator.id,
      createdByName: creator.name,
    };
    this.booths.push(booth);
    // Automatically hop the creator into their freshly opened booth
    this.playerSpaces.set(creator.id, booth.id);
    return { ok: true, booth };
  }

  // Spawns a dedicated Private Booth and moves both players in for 0ms isolated 1v1 voice
  createPrivateDuoBooth(
    p1: Player,
    p2: Player,
    label: string
  ): { ok: boolean; error?: string; booth?: SubRoomBooth } {
    const res = this.createBooth(p1, label);
    if (!res.ok || !res.booth) return res;
    this.playerSpaces.set(p2.id, res.booth.id);
    return res;
  }

  closeBooth(requester: Player, boothId: string): boolean {
    const idx = this.booths.findIndex((b) => b.id === boothId);
    if (idx === -1) return false;
    const booth = this.booths[idx];

    // Host, Admin, creator, or anyone closing an empty booth is allowed
    const occupants = Array.from(this.playerSpaces.values()).filter((s) => s === boothId).length;
    const allowed =
      requester.isHost || requester.isAdmin || booth.createdBy === requester.id || occupants === 0;
    if (!allowed) return false;

    this.booths.splice(idx, 1);
    // Return anyone who was inside back to the Main Lounge cleanly
    for (const [pid, space] of this.playerSpaces.entries()) {
      if (space === boothId) this.playerSpaces.set(pid, 'MAIN');
    }
    return true;
  }

  joinSpace(playerId: string, spaceId: string): boolean {
    if (spaceId !== 'MAIN' && !this.booths.some((b) => b.id === spaceId)) {
      return false;
    }
    if (this.playerSpaces.get(playerId) === spaceId) return false;
    this.playerSpaces.set(playerId, spaceId);
    return true;
  }

  setTrack(sender: Player, urlOrId: string, title?: string): { ok: boolean; error?: string } {
    const videoId = extractYouTubeVideoId(urlOrId);
    if (!videoId) {
      return { ok: false, error: 'Paste a valid YouTube link or 11-character video ID.' };
    }
    this.jukebox = {
      videoId,
      title: (title ?? '').trim().slice(0, 50) || 'YouTube Track',
      isPlaying: true,
      startedAt: Date.now(),
      pausedAtSec: 0,
      addedBy: sender.name,
    };
    return { ok: true };
  }

  togglePlayback(play: boolean): boolean {
    if (!this.jukebox.videoId || this.jukebox.isPlaying === play) return false;
    const now = Date.now();
    if (play) {
      this.jukebox.isPlaying = true;
      this.jukebox.startedAt = now;
    } else {
      const elapsedSec = Math.max(0, (now - this.jukebox.startedAt) / 1000);
      this.jukebox.pausedAtSec = Math.round((this.jukebox.pausedAtSec + elapsedSec) * 10) / 10;
      this.jukebox.isPlaying = false;
    }
    return true;
  }

  clearTrack(): boolean {
    if (!this.jukebox.videoId) return false;
    this.jukebox = {
      videoId: null,
      title: '',
      isPlaying: false,
      startedAt: 0,
      pausedAtSec: 0,
      addedBy: '',
    };
    return true;
  }

  drawIcebreaker(sender: Player, mood: IcebreakerMood): IcebreakerCard {
    const deck = ICEBREAKER_DECKS[mood] ?? ICEBREAKER_DECKS.CHILL;
    const used = this.recentPromptIndices[mood];

    // Pick a prompt not recently shown until the deck cycles through
    let candidates = deck.map((_, i) => i).filter((i) => !used.includes(i));
    if (candidates.length === 0) {
      this.recentPromptIndices[mood] = [];
      candidates = deck.map((_, i) => i);
    }

    const pickedIdx = candidates[randomInt(0, candidates.length)];
    this.recentPromptIndices[mood].push(pickedIdx);

    this.currentIcebreaker = {
      id: `ice-${Date.now()}-${randomInt(100, 999)}`,
      mood,
      prompt: deck[pickedIdx],
      drawnBy: sender.name,
    };
    return this.currentIcebreaker;
  }

  getPlayerSpacesMap(): Record<string, string> {
    return Object.fromEntries(this.playerSpaces.entries());
  }

  buildSnapshot(players: Player[]): LoungeStateSnapshot {
    const playerSpaces: Record<string, string> = {};
    for (const p of players) {
      playerSpaces[p.id] = this.playerSpaces.get(p.id) ?? 'MAIN';
    }
    return {
      booths: this.booths,
      playerSpaces,
      jukebox: { ...this.jukebox },
      icebreaker: this.currentIcebreaker,
    };
  }
}