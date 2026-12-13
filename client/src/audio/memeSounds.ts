import { SoundCueId } from '@nightfall/shared';
import { playVoice } from './audioContext';

export interface MemeSoundMeta {
  id: SoundCueId;
  label: string;
}

export const MEME_SOUND_LIST: MemeSoundMeta[] = [
  { id: 'CAT_LAUGH', label: '😹 Cat Hehe' },
  { id: 'SUS_AMONGUS', label: '🚨 Sus Alert' },
  { id: 'EMOTIONAL_DAMAGE', label: '💀 Violated' },
  { id: 'BRUH_MOMENT', label: '🗿 Bruh / Cap' },
  { id: 'COFFIN_DANCE', label: '⚰️ RIP Squad' },
  { id: 'CHAD_SIGMA', label: '🗿 Giga Chad' },
];

// 1. Viral Cat "Hehehe" Laugh (~2.5s)
function playCatLaugh(ctx: AudioContext): void {
  const syllables = [
    { at: 0.0, dur: 0.14, f0: 540, f1: 690, g: 0.26 },
    { at: 0.17, dur: 0.14, f0: 560, f1: 720, g: 0.28 },
    { at: 0.34, dur: 0.14, f0: 580, f1: 750, g: 0.3 },
    { at: 0.51, dur: 0.14, f0: 560, f1: 720, g: 0.28 },
    { at: 0.68, dur: 0.15, f0: 590, f1: 780, g: 0.3 },
    { at: 0.94, dur: 0.14, f0: 610, f1: 810, g: 0.28 },
    { at: 1.11, dur: 0.14, f0: 630, f1: 840, g: 0.3 },
    { at: 1.28, dur: 0.15, f0: 600, f1: 790, g: 0.28 },
    // Cheeky upward meow-giggle finale
    { at: 1.54, dur: 0.42, f0: 620, f1: 940, g: 0.32 },
    { at: 1.98, dur: 0.48, f0: 880, f1: 520, g: 0.26 },
  ];

  for (const s of syllables) {
    playVoice(ctx, {
      freq: s.f0,
      endFreq: s.f1,
      startAt: s.at,
      duration: s.dur,
      type: 'sawtooth',
      gain: s.g,
      filterFreq: 1250,
      filterType: 'bandpass',
      q: 3.8,
    });
    playVoice(ctx, {
      freq: s.f0 * 2,
      endFreq: s.f1 * 2,
      startAt: s.at,
      duration: s.dur,
      type: 'triangle',
      gain: s.g * 0.45,
      filterFreq: 2100,
      filterType: 'bandpass',
      q: 3.0,
    });
  }
}

// 2. Among Us Emergency / Sus Riff (~2.6s)
function playSusAlert(ctx: AudioContext): void {
  // Sub bass slam
  playVoice(ctx, { freq: 110, endFreq: 42, startAt: 0, duration: 0.55, type: 'sine', gain: 0.45 });

  const notes = [
    { at: 0.12, dur: 0.2, f: 523.25 }, // C5
    { at: 0.36, dur: 0.2, f: 622.25 }, // Eb5
    { at: 0.6, dur: 0.2, f: 698.46 },  // F5
    { at: 0.84, dur: 0.2, f: 739.99 }, // F#5
    { at: 1.08, dur: 0.2, f: 698.46 }, // F5
    { at: 1.32, dur: 0.2, f: 622.25 }, // Eb5
    { at: 1.56, dur: 0.36, f: 523.25 }, // C5
    { at: 2.02, dur: 0.16, f: 466.16 }, // Bb4
    { at: 2.2, dur: 0.16, f: 587.33 },  // D5
    { at: 2.38, dur: 0.32, f: 523.25 }, // C5
  ];

  for (const n of notes) {
    playVoice(ctx, {
      freq: n.f,
      startAt: n.at,
      duration: n.dur,
      type: 'sawtooth',
      gain: 0.24,
      filterFreq: 1650,
      q: 2.0,
    });
    playVoice(ctx, {
      freq: n.f * 0.5,
      startAt: n.at,
      duration: n.dur,
      type: 'triangle',
      gain: 0.22,
    });
  }
}

// 3. Dramatic Movie-Trailer "Emotional Damage / Violated" Chord Drop (~2.7s)
function playEmotionalDamage(ctx: AudioContext): void {
  const chords = [
    { at: 0.0, dur: 0.65, root: 73.42, third: 174.61, fifth: 220.0 },   // Dm
    { at: 0.68, dur: 0.65, root: 58.27, third: 146.83, fifth: 174.61 }, // Bb
    { at: 1.36, dur: 0.65, root: 49.0, third: 146.83, fifth: 196.0 },   // Gm
    { at: 2.04, dur: 0.72, root: 55.0, third: 138.59, fifth: 220.0 },   // A
  ];

  for (const c of chords) {
    playVoice(ctx, { freq: c.root, endFreq: c.root * 0.94, startAt: c.at, duration: c.dur, type: 'sine', gain: 0.42 });
    playVoice(ctx, { freq: c.third, startAt: c.at, duration: c.dur, type: 'sawtooth', gain: 0.18, filterFreq: 950, q: 1.8 });
    playVoice(ctx, { freq: c.fifth, startAt: c.at, duration: c.dur, type: 'sawtooth', gain: 0.18, filterFreq: 1100, q: 1.8 });
  }
}

// 4. Deadpan "Bruh / Cap" Vocal Pitch Drop + Rimshot (~2.4s)
function playBruhMoment(ctx: AudioContext): void {
  // Dual-formant low vocal groan ("Bruhhhhh")
  playVoice(ctx, {
    freq: 158,
    endFreq: 74,
    startAt: 0.0,
    duration: 1.25,
    type: 'sawtooth',
    gain: 0.34,
    filterFreq: 440,
    filterType: 'bandpass',
    q: 4.5,
  });
  playVoice(ctx, {
    freq: 158,
    endFreq: 74,
    startAt: 0.0,
    duration: 1.25,
    type: 'sawtooth',
    gain: 0.24,
    filterFreq: 1180,
    filterType: 'bandpass',
    q: 4.0,
  });

  // Deadpan "ba-dum-tss" / sad slide tail
  playVoice(ctx, { freq: 311.13, endFreq: 293.66, startAt: 1.4, duration: 0.28, type: 'triangle', gain: 0.26 });
  playVoice(ctx, { freq: 293.66, endFreq: 277.18, startAt: 1.72, duration: 0.28, type: 'triangle', gain: 0.26 });
  playVoice(ctx, { freq: 261.63, endFreq: 165.0, startAt: 2.04, duration: 0.42, type: 'triangle', gain: 0.28 });
}

// 5. Astronomia Coffin Dance Riff (~2.9s)
function playCoffinDance(ctx: AudioContext): void {
  const lead = [
    { at: 0.0, dur: 0.16, f: 349.23 },  // F4
    { at: 0.18, dur: 0.16, f: 349.23 }, // F4
    { at: 0.36, dur: 0.16, f: 523.25 }, // C5
    { at: 0.54, dur: 0.16, f: 466.16 }, // Bb4
    { at: 0.72, dur: 0.16, f: 440.0 },  // A4
    { at: 0.9, dur: 0.16, f: 392.0 },   // G4
    { at: 1.08, dur: 0.16, f: 392.0 },  // G4
    { at: 1.26, dur: 0.16, f: 392.0 },  // G4
    { at: 1.44, dur: 0.16, f: 466.16 }, // Bb4
    { at: 1.62, dur: 0.16, f: 440.0 },  // A4
    { at: 1.8, dur: 0.16, f: 392.0 },   // G4
    { at: 1.98, dur: 0.16, f: 349.23 }, // F4
    { at: 2.16, dur: 0.14, f: 349.23 }, // F4
    { at: 2.32, dur: 0.14, f: 880.0 },  // A5
    { at: 2.48, dur: 0.14, f: 783.99 }, // G5
    { at: 2.64, dur: 0.24, f: 880.0 },  // A5
  ];

  for (const n of lead) {
    playVoice(ctx, { freq: n.f, startAt: n.at, duration: n.dur, type: 'square', gain: 0.16, filterFreq: 1800 });
    playVoice(ctx, { freq: n.f * 0.5, startAt: n.at, duration: n.dur, type: 'triangle', gain: 0.22 });
  }

  // Four-on-the-floor EDM kick pulse
  for (let i = 0; i < 8; i++) {
    playVoice(ctx, { freq: 115, endFreq: 45, startAt: i * 0.36, duration: 0.18, type: 'sine', gain: 0.38 });
  }
}

// 6. Giga Chad Phonk Bass + Heroic Riff (~2.8s)
function playChadSigma(ctx: AudioContext): void {
  const bassBeats = [0, 0.35, 0.7, 1.05, 1.4, 1.75, 2.1, 2.45];
  for (const at of bassBeats) {
    playVoice(ctx, { freq: 92, endFreq: 38, startAt: at, duration: 0.26, type: 'sine', gain: 0.46 });
  }

  const riff = [
    { at: 0.0, dur: 0.32, f: 164.81 },  // E3
    { at: 0.35, dur: 0.32, f: 196.0 },  // G3
    { at: 0.7, dur: 0.32, f: 220.0 },   // A3
    { at: 1.05, dur: 0.32, f: 246.94 }, // B3
    { at: 1.4, dur: 0.32, f: 261.63 },  // C4
    { at: 1.75, dur: 0.32, f: 246.94 }, // B3
    { at: 2.1, dur: 0.32, f: 329.63 },  // E4
    { at: 2.45, dur: 0.42, f: 392.0 },  // G4
  ];

  for (const r of riff) {
    playVoice(ctx, { freq: r.f, startAt: r.at, duration: r.dur, type: 'sawtooth', gain: 0.24, filterFreq: 1350, q: 2.2 });
  }
}

export function playMemeCue(ctx: AudioContext, cue: SoundCueId): boolean {
  if (cue === 'CAT_LAUGH') {
    playCatLaugh(ctx);
    return true;
  }
  if (cue === 'SUS_AMONGUS') {
    playSusAlert(ctx);
    return true;
  }
  if (cue === 'EMOTIONAL_DAMAGE') {
    playEmotionalDamage(ctx);
    return true;
  }
  if (cue === 'BRUH_MOMENT') {
    playBruhMoment(ctx);
    return true;
  }
  if (cue === 'COFFIN_DANCE') {
    playCoffinDance(ctx);
    return true;
  }
  if (cue === 'CHAD_SIGMA') {
    playChadSigma(ctx);
    return true;
  }
  return false;
}