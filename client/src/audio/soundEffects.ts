import { SoundCueId } from '@nightfall/shared';
import { getAudioContext, getSfxVolume, playVoice, setSfxVolume } from './audioContext';
import { playMemeCue } from './memeSounds';

export { getSfxVolume, setSfxVolume };

export function playPartySound(cue: SoundCueId | string): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (playMemeCue(ctx, cue)) return;

  if (cue === 'OMEN') {
    playVoice(ctx, { freq: 329.63, startAt: 0, duration: 0.45, type: 'sine', gain: 0.22 });
    playVoice(ctx, { freq: 311.13, startAt: 0.25, duration: 0.55, type: 'sine', gain: 0.22 });
    return;
  }

  // Subtle 2-note chime for automatic phase transitions
  playVoice(ctx, { freq: 523.25, startAt: 0, duration: 0.16, type: 'sine', gain: 0.16 });
  playVoice(ctx, { freq: 659.25, startAt: 0.12, duration: 0.22, type: 'sine', gain: 0.16 });
}

export const playSystemCue = playPartySound;