// Types for Sprint 3B: Room-under-Room Side Booths, Synced Jukebox & Icebreaker Deck

export type IcebreakerMood = 'CHILL' | 'SPICY' | 'CHAOS';

export interface SubRoomBooth {
  id: string;
  name: string;
  createdBy: string;
  createdByName: string;
}

export interface JukeboxState {
  videoId: string | null;
  title: string;
  isPlaying: boolean;
  startedAt: number;    // Unix ms when playback last started/resumed
  pausedAtSec: number;  // Track offset in seconds when paused or last resumed
  addedBy: string;
}

export interface IcebreakerCard {
  id: string;
  mood: IcebreakerMood;
  prompt: string;
  drawnBy: string;
}

export interface LoungeStateSnapshot {
  booths: SubRoomBooth[];
  // Maps playerId -> 'MAIN' or a booth.id (defaults to 'MAIN' when absent)
  playerSpaces: Record<string, string>;
  jukebox: JukeboxState;
  icebreaker: IcebreakerCard | null;
}