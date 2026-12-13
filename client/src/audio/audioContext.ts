let sharedCtx: AudioContext | null = null;

let sfxMasterVolume = (() => {
  if (typeof window === 'undefined') return 0.75;
  const raw = localStorage.getItem('nightfall_sfx_volume');
  const parsed = raw !== null ? Number(raw) : 0.75;
  return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0.75;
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

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || sfxMasterVolume <= 0.01) return null;
  if (!sharedCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) sharedCtx = new Ctx();
  }
  if (sharedCtx && sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playVoice(
  ctx: AudioContext,
  opts: {
    freq: number;
    endFreq?: number;
    startAt: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
    filterFreq?: number;
    filterType?: BiquadFilterType;
    q?: number;
  }
): void {
  const t0 = ctx.currentTime + opts.startAt;
  const t1 = t0 + opts.duration;
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  osc.type = opts.type ?? 'triangle';
  osc.frequency.setValueAtTime(opts.freq, t0);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t1);
  }

  const peak = Math.max(0.001, (opts.gain ?? 0.25) * sfxMasterVolume);
  gainNode.gain.setValueAtTime(0.0001, t0);
  gainNode.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.025, opts.duration * 0.2));
  gainNode.gain.exponentialRampToValueAtTime(0.0001, t1);

  if (opts.filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq, t0);
    filter.Q.setValueAtTime(opts.q ?? 2.5, t0);
    osc.connect(filter);
    filter.connect(gainNode);
  } else {
    osc.connect(gainNode);
  }

  gainNode.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t1 + 0.03);
}