import { SoundCueId } from '@nightfall/shared';

let audioCtx: AudioContext | null = null;
let sfxMasterVolume = (() => {
  if (typeof window === 'undefined') return 0.7;
  const raw = localStorage.getItem('nightfall_sfx_volume');
  const parsed = raw !== null ? Number(raw) : 0.7;
  return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0.7;
})();

export function getSfxVolume(): number {
  return Math.round(sfxMasterVolume * 100);
}

export function setSfxVolume(percent: number): void {
  sfxMasterVolume = Math.min(1, Math.max(0, percent / 100));
  if (typeof window !== 'undefined') {
    localStorage.setItem('nightfall_sfx_volume', String(sfxMasterVolume));
  }
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainScale = 0.25,
  delaySec = 0
): void {
  const ctx = getContext();
  if (!ctx || sfxMasterVolume <= 0.01) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  const peak = Math.max(0.001, gainScale * sfxMasterVolume);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.03);
}

export function playPartySound(cue: SoundCueId | string): void {
  if (cue === 'GAVEL') {
    playTone(180, 0.14, 'triangle', 0.4, 0);
    playTone(130, 0.22, 'triangle', 0.45, 0.16);
  } else if (cue === 'DRUM_ROLL') {
    for (let i = 0; i < 6; i++) {
      playTone(140 + i * 12, 0.08, 'triangle', 0.25, i * 0.08);
    }
  } else if (cue === 'BASS_DROP') {
    playTone(95, 0.55, 'sawtooth', 0.32, 0);
    playTone(55, 0.65, 'sine', 0.42, 0.08);
  } else if (cue === 'CRICKETS') {
    playTone(4200, 0.06, 'sine', 0.12, 0);
    playTone(4200, 0.06, 'sine', 0.12, 0.09);
    playTone(4200, 0.06, 'sine', 0.12, 0.35);
  } else if (cue === 'SAD_TROMBONE') {
    playTone(293.66, 0.24, 'sawtooth', 0.24, 0);
    playTone(277.18, 0.24, 'sawtooth', 0.24, 0.26);
    playTone(261.63, 0.24, 'sawtooth', 0.24, 0.52);
    playTone(246.94, 0.52, 'sawtooth', 0.26, 0.78);
  } else if (cue === 'AIRHORN') {
    playTone(440, 0.32, 'sawtooth', 0.32, 0);
    playTone(554.37, 0.32, 'sawtooth', 0.28, 0);
  } else if (cue === 'BOING') {
    playTone(220, 0.28, 'sine', 0.3, 0);
    playTone(390, 0.22, 'sine', 0.26, 0.12);
  } else if (cue === 'VINE_BOOM') {
    playTone(68, 0.6, 'sine', 0.5, 0);
  } else if (cue === 'OMEN') {
    playTone(329.63, 0.45, 'sine', 0.22, 0);
    playTone(311.13, 0.55, 'sine', 0.22, 0.25);
  } else {
    playTone(523.25, 0.16, 'sine', 0.18, 0);
    playTone(659.25, 0.22, 'sine', 0.18, 0.12);
  }
}

export const playSystemCue = playPartySound;