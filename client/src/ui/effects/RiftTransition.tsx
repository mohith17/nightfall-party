import { useEffect, useRef } from 'react';

interface RiftTransitionProps {
  triggerKey: string;
  onBlackout?: () => void;
}

const GEEK_TOKENS = [
  '0', '1', '01', '10', '0x7F', '0xA4', 'FF', 'E8', '90', 'C3',
  'λ', 'Σ', 'Δ', 'Ω', '⊕', '◈', '▸', '0110', '1001', 'SYS', 'ACK', 'HEX',
];

function createMatrixCodeTile(accent: string, opaqueBase: boolean): HTMLCanvasElement {
  const size = 512;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (!tctx) return tile;

  if (opaqueBase) {
    tctx.fillStyle = '#050814';
    tctx.fillRect(0, 0, size, size);
  }

  const colW = 16;
  const rowH = 14;
  const cols = Math.floor(size / colW);
  const rows = Math.floor(size / rowH);

  tctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  tctx.textAlign = 'center';
  tctx.textBaseline = 'middle';

  for (let c = 0; c < cols; c++) {
    const streamLen = 8 + ((c * 7) % 14);
    const headRow = (c * 11 + 5) % rows;

    for (let r = 0; r < rows; r++) {
      const distFromHead = (headRow - r + rows) % rows;
      if (!opaqueBase && distFromHead > streamLen) continue;

      const hash = (c * 31 + r * 17) & 255;
      const token = GEEK_TOKENS[hash % GEEK_TOKENS.length];
      const cx = c * colW + colW * 0.5;
      const cy = r * rowH + rowH * 0.5;

      if (distFromHead === 0) {
        tctx.globalAlpha = 0.96;
        tctx.fillStyle = '#ffffff';
      } else if (distFromHead <= 2) {
        tctx.globalAlpha = 0.88;
        tctx.fillStyle = '#38bdf8';
      } else if (distFromHead <= streamLen) {
        const fade = Math.max(0.16, 1 - distFromHead / streamLen);
        tctx.globalAlpha = fade * 0.84;
        tctx.fillStyle = c % 2 === 0 ? accent : '#38bdf8';
      } else {
        tctx.globalAlpha = 0.14;
        tctx.fillStyle = accent;
      }

      tctx.fillText(token, cx, cy);
    }
  }

  if (opaqueBase) {
    tctx.globalAlpha = 0.24;
    tctx.fillStyle = '#000000';
    for (let y = 0; y < size; y += 3) {
      tctx.fillRect(0, y, size, 1);
    }
  }

  tctx.globalAlpha = 1;
  return tile;
}

function drawTiledMatrix(
  ctx: CanvasRenderingContext2D,
  baseTile: HTMLCanvasElement,
  fastTile: HTMLCanvasElement,
  width: number,
  height: number,
  scrollY: number
): void {
  const size = baseTile.width;
  const off1 = Math.floor(scrollY) % size;
  const off2 = Math.floor(scrollY * 1.65) % size;

  for (let x = 0; x < width; x += size) {
    for (let y = -size + off1; y < height; y += size) {
      ctx.drawImage(baseTile, x, y);
    }
    for (let y = -size + off2; y < height; y += size) {
      ctx.drawImage(fastTile, x + 8, y);
    }
  }
}

export function RiftTransition({ triggerKey, onBlackout }: RiftTransitionProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevKeyRef = useRef<string>(triggerKey);
  const blackoutCbRef = useRef(onBlackout);
  blackoutCbRef.current = onBlackout;

  useEffect(() => {
    if (prevKeyRef.current === triggerKey) return;
    prevKeyRef.current = triggerKey;

    const canvas = canvasRef.current;
    if (!canvas) {
      blackoutCbRef.current?.();
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      blackoutCbRef.current?.();
      return;
    }

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      blackoutCbRef.current?.();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue('--accent').trim() || '#818cf8';

    const baseMatrixTile = createMatrixCodeTile(accent, true);
    const fastMatrixTile = createMatrixCodeTile(accent, false);

    const colW = width < 640 ? 14 : 18;
    const rowH = colW;
    const cols = Math.ceil(width / colW);
    const rows = Math.ceil(height / rowH) + 3;

    // Independent randomized intervals (start delays) & velocity curves per column,
    // normalized so every column completes at the exact same moment (localT = 1).
    const seed = Math.random() * 997;
    const closeDelay = new Float32Array(cols);
    const closeExp = new Float32Array(cols);
    const openDelay = new Float32Array(cols);
    const openExp = new Float32Array(cols);
    const colSeed = new Uint16Array(cols);

    for (let c = 0; c < cols; c++) {
      const h1 = Math.sin(c * 12.9898 + seed) * 43758.5453;
      const f1 = h1 - Math.floor(h1);
      const h2 = Math.sin(c * 78.233 + seed * 1.9) * 29471.1327;
      const f2 = h2 - Math.floor(h2);
      const h3 = Math.sin(c * 45.164 + seed * 2.7) * 19283.4719;
      const f3 = h3 - Math.floor(h3);

      // Wide staggered intervals (0%..38%) + distinct acceleration curves (0.72..1.48)
      closeDelay[c] = f1 * 0.38;
      closeExp[c] = 0.72 + f2 * 0.76;

      openDelay[c] = f3 * 0.38;
      openExp[c] = 0.72 + (1 - f1) * 0.76;

      colSeed[c] = Math.floor(f2 * 1024);
    }

    let didBlackout = false;
    const triggerBlackoutOnce = () => {
      if (didBlackout) return;
      didBlackout = true;
      blackoutCbRef.current?.();
    };

    const durationMs = 1040;
    const splitPoint = 0.48;
    const fringeRows = 5;
    const start = performance.now();
    let rafId = 0;

    ctx.font = `700 ${Math.max(10, colW - 4)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const render = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const scrollY = elapsed * 0.42;
      const tick = Math.floor(elapsed / 42);
      ctx.clearRect(0, 0, width, height);

      // STAGE 1 (0.00 -> 0.48): Matrix columns drop with varied intervals & speeds, all landing at s1 = 1
      if (t < splitPoint) {
        const s1 = t / splitPoint;
        const travelH = height + rowH * fringeRows;

        ctx.save();
        ctx.beginPath();
        for (let c = 0; c < cols; c++) {
          const d = closeDelay[c];
          if (s1 <= d) continue;
          const localT = (s1 - d) / (1 - d);
          const progress = Math.pow(localT, closeExp[c]);
          const solidH = Math.max(0, progress * travelH - rowH * (fringeRows - 1));
          if (solidH > 0) {
            ctx.rect(c * colW, 0, colW + 0.6, Math.min(height, solidH));
          }
        }
        ctx.clip();
        drawTiledMatrix(ctx, baseMatrixTile, fastMatrixTile, width, height, scrollY);
        ctx.restore();

        // Luminous Matrix rain leading heads on each falling column
        for (let c = 0; c < cols; c++) {
          const d = closeDelay[c];
          if (s1 <= d) continue;
          const localT = (s1 - d) / (1 - d);
          const progress = Math.pow(localT, closeExp[c]);
          const headY = progress * travelH;
          const headRow = Math.floor(headY / rowH);
          const centerX = c * colW + colW * 0.5;

          for (let k = 0; k < fringeRows; k++) {
            const r = headRow - k;
            if (r < 0 || r >= rows) continue;
            const gy = r * rowH + rowH * 0.5;
            if (gy > height + rowH) continue;

            const fade = 1 - k / fringeRows;
            ctx.globalAlpha = Math.min(1, fade * 1.05);
            ctx.fillStyle = k === 0 ? '#ffffff' : k === 1 ? '#38bdf8' : accent;
            const glyph = GEEK_TOKENS[(colSeed[c] + r * 7 + tick + k * 3) % GEEK_TOKENS.length];
            ctx.fillText(glyph, centerX, gy);
          }
        }
        ctx.globalAlpha = 1;

        rafId = requestAnimationFrame(render);
        return;
      }

      // 100% of columns have reached bottom -> swap Screen A to Screen B underneath!
      triggerBlackoutOnce();

      // STAGE 2 (0.48 -> 1.00): Matrix curtain continues falling off the bottom with varied intervals & speeds,
      // finishing across all columns simultaneously at s2 = 1
      const s2 = (t - splitPoint) / (1 - splitPoint);
      const travelH = height + rowH * fringeRows;

      ctx.save();
      ctx.beginPath();
      for (let c = 0; c < cols; c++) {
        const d = openDelay[c];
        const localT = s2 <= d ? 0 : (s2 - d) / (1 - d);
        const progress = Math.pow(localT, openExp[c]);
        const topEdgeY = progress * travelH;
        const solidTop = topEdgeY + rowH * (fringeRows - 1);
        if (solidTop < height) {
          ctx.rect(c * colW, Math.max(0, solidTop), colW + 0.6, height - Math.max(0, solidTop));
        }
      }
      ctx.clip();
      drawTiledMatrix(ctx, baseMatrixTile, fastMatrixTile, width, height, scrollY);
      ctx.restore();

      // Glowing Matrix glyph fringe along the falling top edge of each column
      for (let c = 0; c < cols; c++) {
        const d = openDelay[c];
        const localT = s2 <= d ? 0 : (s2 - d) / (1 - d);
        const progress = Math.pow(localT, openExp[c]);
        const topEdgeY = progress * travelH;
        if (topEdgeY >= height) continue;

        const edgeRow = Math.floor(topEdgeY / rowH);
        const centerX = c * colW + colW * 0.5;

        for (let k = 0; k < fringeRows; k++) {
          const r = edgeRow + k;
          if (r < 0 || r >= rows) continue;
          const gy = r * rowH + rowH * 0.5;
          if (gy > height) break;

          const fade = 1 - k / fringeRows;
          ctx.globalAlpha = Math.min(1, fade * 1.05);
          ctx.fillStyle = k === 0 ? '#ffffff' : k === 1 ? '#38bdf8' : accent;
          const glyph = GEEK_TOKENS[(colSeed[c] + r * 11 + tick + k * 5) % GEEK_TOKENS.length];
          ctx.fillText(glyph, centerX, gy);
        }
      }
      ctx.globalAlpha = 1;

      if (t < 1) {
        rafId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      triggerBlackoutOnce();
    };
  }, [triggerKey]);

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
        zIndex: 98,
      }}
    />
  );
}