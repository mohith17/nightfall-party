import { useEffect, useRef } from 'react';
import { getAudioContext } from './audioContext';

export function useSystemAudioCue(audioCue: string | undefined, enabled: boolean) {
  const lastCueRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!enabled || !audioCue || audioCue === lastCueRef.current) return;
    lastCueRef.current = audioCue;

    // Reuse the shared singleton AudioContext so browsers never hit the context cap
    const ctx = getAudioContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const isNight = audioCue.includes('NIGHT');
      osc.type = isNight ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(isNight ? 196 : 440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(
        isNight ? 146.8 : 587.3,
        ctx.currentTime + 0.45
      );

      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.52);
    } catch {
      // Ignore autoplay restrictions before first user click
    }
  }, [audioCue, enabled]);
}