import { useEffect, useRef } from 'react';
import { ThemeId } from '@nightfall/shared';

interface NebulaMeshBackdropProps {
  theme: ThemeId;
}

interface StarNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

const PALETTES: Record<
  ThemeId,
  { bgTop: string; bgBot: string; orbA: string; orbB: string; dot: string; line: string }
> = {
  'pastel-cream': {
    bgTop: '#fdf6f0',
    bgBot: '#f7e5dc',
    orbA: 'rgba(224, 122, 143, 0.28)',
    orbB: 'rgba(251, 191, 36, 0.22)',
    dot: 'rgba(180, 83, 108, 0.55)',
    line: '224, 122, 143',
  },
  'burgundy-noir': {
    bgTop: '#16090e',
    bgBot: '#240b15',
    orbA: 'rgba(251, 113, 133, 0.28)',
    orbB: 'rgba(192, 38, 211, 0.2)',
    dot: 'rgba(253, 164, 175, 0.72)',
    line: '251, 113, 133',
  },
  'midnight-slate': {
    bgTop: '#070b14',
    bgBot: '#0f172a',
    orbA: 'rgba(129, 140, 248, 0.3)',
    orbB: 'rgba(56, 189, 248, 0.22)',
    dot: 'rgba(199, 210, 254, 0.75)',
    line: '129, 140, 248',
  },
  'emerald-velvet': {
    bgTop: '#040d0a',
    bgBot: '#0a221b',
    orbA: 'rgba(52, 211, 153, 0.26)',
    orbB: 'rgba(20, 184, 166, 0.2)',
    dot: 'rgba(167, 243, 208, 0.74)',
    line: '52, 211, 153',
  },
  'cyber-dusk': {
    bgTop: '#090516',
    bgBot: '#180c36',
    orbA: 'rgba(34, 211, 238, 0.28)',
    orbB: 'rgba(232, 121, 249, 0.24)',
    dot: 'rgba(165, 243, 252, 0.78)',
    line: '34, 211, 238',
  },
  'obsidian-gold': {
    bgTop: '#050507',
    bgBot: '#14110b',
    orbA: 'rgba(245, 158, 11, 0.24)',
    orbB: 'rgba(217, 119, 6, 0.18)',
    dot: 'rgba(253, 230, 138, 0.74)',
    line: '245, 158, 11',
  },
};

export function NebulaMeshBackdrop({ theme }: NebulaMeshBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.5,
    y: 0.5,
    active: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = PALETTES[theme] ?? PALETTES['midnight-slate'];
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let nodes: StarNode[] = [];

    const initScene = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = w < 640 ? 28 : 54;
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.42,
        r: 1.4 + Math.random() * 1.8,
      }));
    };

    initScene();

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(initScene, 150);
    };

    const onMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);

    let rafId = 0;
    const start = performance.now();

    const drawFrame = (now: number) => {
      const t = (now - start) / 1000;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, palette.bgTop);
      bg.addColorStop(1, palette.bgBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const px = pointerRef.current.active ? pointerRef.current.x : w * 0.5;
      const py = pointerRef.current.active ? pointerRef.current.y : h * 0.45;
      const orb1X = w * 0.25 + Math.sin(t * 0.35) * 60 + (px - w * 0.5) * 0.08;
      const orb1Y = h * 0.28 + Math.cos(t * 0.28) * 45 + (py - h * 0.5) * 0.08;
      const orb2X = w * 0.78 + Math.cos(t * 0.32) * 65 - (px - w * 0.5) * 0.06;
      const orb2Y = h * 0.72 + Math.sin(t * 0.4) * 50 - (py - h * 0.5) * 0.06;

      const rad = Math.max(w, h) * 0.42;
      const g1 = ctx.createRadialGradient(orb1X, orb1Y, 10, orb1X, orb1Y, rad);
      g1.addColorStop(0, palette.orbA);
      g1.addColorStop(1, 'transparent');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      const g2 = ctx.createRadialGradient(orb2X, orb2Y, 10, orb2X, orb2Y, rad);
      g2.addColorStop(0, palette.orbB);
      g2.addColorStop(1, 'transparent');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);

      const linkDist = w < 640 ? 105 : 135;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!reducedMotion) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > w) n.vx *= -1;
          if (n.y < 0 || n.y > h) n.vy *= -1;

          if (pointerRef.current.active) {
            const dx = px - n.x;
            const dy = py - n.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 28 && dist < 170) {
              n.x += (dx / dist) * 0.35;
              n.y += (dy / dist) * 0.35;
            }
          }
        }

        ctx.fillStyle = palette.dot;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const d = Math.hypot(n.x - m.x, n.y - m.y);
          if (d < linkDist) {
            const alpha = (1 - d / linkDist) * 0.24;
            ctx.strokeStyle = `rgba(${palette.line}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
        }

        if (pointerRef.current.active) {
          const dp = Math.hypot(n.x - px, n.y - py);
          if (dp < linkDist * 1.15) {
            const alpha = (1 - dp / (linkDist * 1.15)) * 0.42;
            ctx.strokeStyle = `rgba(${palette.line}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(px, py);
            ctx.stroke();
          }
        }
      }
    };

    if (reducedMotion) {
      drawFrame(performance.now());
    } else {
      const loop = (now: number) => {
        if (!document.hidden) drawFrame(now);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  );
}