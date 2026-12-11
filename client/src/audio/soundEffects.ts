import { SoundCueId } from '@nightfall/shared';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playPartySound(cue: SoundCueId | 'OMEN'): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (cue === 'GAVEL') {
    [0, 0.14].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(175, now + offset);
      osc.frequency.exponentialRampToValueAtTime(52, now + offset + 0.11);
      gain.gain.setValueAtTime(0.45, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    });
  } else if (cue === 'BASS_DROP') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.75);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.82);
  } else if (cue === 'CRICKETS') {
    [0, 0.12, 0.45, 0.57].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(4200, now + offset);
      osc.frequency.setValueAtTime(4650, now + offset + 0.04);
      gain.gain.setValueAtTime(0.09, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    });
  } else if (cue === 'DRUM_ROLL') {
    // Rapid accelerating snare hits + final crash
    const hits = 16;
    for (let i = 0; i < hits; i++) {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 + i * 4, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.05);
      const vol = 0.08 + (i / hits) * 0.25;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }
    // Final crash hit
    const crashTime = now + hits * 0.065;
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const crashGain = ctx.createGain();
    crashGain.gain.setValueAtTime(0.28, crashTime);
    crashGain.gain.exponentialRampToValueAtTime(0.001, crashTime + 0.42);
    noise.connect(filter);
    filter.connect(crashGain);
    crashGain.connect(ctx.destination);
    noise.start(crashTime);
  } else if (cue === 'SAD_TROMBONE') {
    // Classic Wah-Wah-Wah-Waaah comedy fail horn
    const notes = [
      { freq: 293.66, start: 0, dur: 0.24 },
      { freq: 277.18, start: 0.26, dur: 0.24 },
      { freq: 261.63, start: 0.52, dur: 0.24 },
      { freq: 246.94, start: 0.78, dur: 0.65 },
    ];
    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      if (idx === 3) {
        osc.frequency.linearRampToValueAtTime(222, now + n.start + n.dur);
      }
      gain.gain.setValueAtTime(0.18, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });
  } else if (cue === 'AIRHORN') {
    // Triple stadium hype horn
    [0, 0.14, 0.28].forEach((offset, idx) => {
      const dur = idx === 2 ? 0.52 : 0.11;
      [480, 605].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + offset);
        gain.gain.setValueAtTime(0.14, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      });
    });
  } else if (cue === 'BOING') {
    // Bouncy cartoon spring for sus excuses
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.42);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  } else if (cue === 'VINE_BOOM') {
    // Punchy sub-thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.45);
    gain.gain.setValueAtTime(0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  } else if (cue === 'GASP' || cue === 'OMEN') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(cue === 'OMEN' ? 240 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(cue === 'OMEN' ? 580 : 190, now + 0.65);
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.72);
  }
}