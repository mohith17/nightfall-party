import { CSSProperties, useEffect, useState } from 'react';

const GLYPHS = '⠿⣿⠟⠯⠷⠾⡏⢹⣰⣆01#X*+';

interface DotMatrixTextProps {
  text: string;
  triggerKey?: string | number;
  durationMs?: number;
  style?: CSSProperties;
  className?: string;
}

export function DotMatrixText({
  text,
  triggerKey,
  durationMs = 460,
  style,
  className,
}: DotMatrixTextProps) {
  const [display, setDisplay] = useState(text);
  const [scrambling, setScrambling] = useState(false);

  useEffect(() => {
    if (!text) {
      setDisplay('');
      return;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(text);
      return;
    }

    setScrambling(true);
    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const lockedCount = Math.floor(progress * text.length);

      let out = '';
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === ' ' || ch === ':' || ch === '·' || i < lockedCount) {
          out += ch;
        } else {
          out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      setDisplay(out);

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(text);
        setScrambling(false);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [text, triggerKey, durationMs]);

  return (
    <span
      className={className}
      style={{
        display: 'inline-block',
        fontVariantNumeric: 'tabular-nums',
        textShadow: scrambling ? '0 0 12px var(--accent)' : undefined,
        transition: 'text-shadow 180ms ease',
        ...style,
      }}
    >
      {display}
    </span>
  );
}