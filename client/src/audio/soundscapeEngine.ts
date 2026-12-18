// Procedural Web Audio API Soundscapes Mixer (Rain, Brown Noise, Fireplace, Night Breeze)

export type SoundscapeId = 'rain' | 'brown' | 'fire' | 'wind';

export interface SoundscapeChannel {
  id: SoundscapeId;
  label: string;
  emoji: string;
}

export const SOUNDSCAPE_CHANNELS: SoundscapeChannel[] = [
  { id: 'rain', label: 'Monsoon Rain', emoji: '🌧️' },
  { id: 'brown', label: 'Deep Focus Noise', emoji: '🌊' },
  { id: 'fire', label: 'Fireplace Crackle', emoji: '🔥' },
  { id: 'wind', label: 'Midnight Breeze', emoji: '🍃' },
];

class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private gains = new Map<SoundscapeId, GainNode>();
  private started = false;

  private ensureInit(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.started && this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
      return this.ctx;
    }

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;

    const ctx = new Ctx();
    this.ctx = ctx;
    this.started = true;

    // 1. Monsoon Rain: pink-tinted filtered noise
    this.buildNoiseChannel(ctx, 'rain', 'pink', 'bandpass', 1100, 0.7, 0.35);

    // 2. Deep Focus Brown Noise: smooth low-passed brownian rumble
    this.buildNoiseChannel(ctx, 'brown', 'brown', 'lowpass', 360, 0.6, 0.45);

    // 3. Fireplace Crackle: sparse popping impulses + warm low ember hiss
    this.buildNoiseChannel(ctx, 'fire', 'crackle', 'bandpass', 1900, 1.4, 0.42);

    // 4. Midnight Breeze: gently modulated low-pass noise via slow LFO
    const windFilter = this.buildNoiseChannel(ctx, 'wind', 'pink', 'lowpass', 480, 2.2, 0.3);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    lfo.start();

    return ctx;
  }

  private buildNoiseChannel(
    ctx: AudioContext,
    id: SoundscapeId,
    kind: 'pink' | 'brown' | 'crackle',
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    maxScale: number
  ): BiquadFilterNode {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4; // 4-second seamless loop buffer
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === 'brown') {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
      } else if (kind === 'crackle') {
        // Rare sharp micro-pops over soft ember hiss
        const pop = Math.random() < 0.0018 ? (Math.random() * 2 - 1) * 0.95 : 0;
        data[i] = white * 0.06 + pop;
      } else {
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 0.9;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.value = 0;
    (gain as GainNode & { _maxScale?: number })._maxScale = maxScale;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.gains.set(id, gain);
    return filter;
  }

  setVolume(id: SoundscapeId, percent: number): void {
    const clamped = Math.min(100, Math.max(0, percent));
    if (clamped > 0 && !this.started) {
      this.ensureInit();
    }
    const ctx = this.ctx;
    const gain = this.gains.get(id) as (GainNode & { _maxScale?: number }) | undefined;
    if (!ctx || !gain) return;
    if (clamped > 0 && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const target = (clamped / 100) * (gain._maxScale ?? 0.35);
    gain.gain.setTargetAtTime(target, ctx.currentTime, 0.06);
  }

  stopAll(): void {
    if (!this.ctx) return;
    for (const gain of this.gains.values()) {
      gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }
}

export const soundscapeEngine = new SoundscapeEngine();