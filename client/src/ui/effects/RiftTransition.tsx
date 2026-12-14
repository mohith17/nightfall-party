import { useEffect, useRef } from 'react';

interface RiftTransitionProps {
  triggerKey: string;
  onBlackout?: () => void;
}

interface Point {
  x: number;
  y: number;
}

interface FractureShard {
  points: Point[];
  dirX: number;
  dirY: number;
  rotSpeed: number;
  speedScale: number;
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

    // Smaller crisp pixel blocks
    const cell = width < 640 ? 6 : 8;
    const cols = Math.ceil(width / cell);
    const rows = Math.ceil(height / cell);
    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxRadius = Math.hypot(width, height) * 0.68;

    // 1. Precompute staggered column drops for top-to-bottom true-black pixel cascade
    const seed = Math.random() * 1000;
    const colDelay = new Float32Array(cols);
    const colSpeed = new Float32Array(cols);
    for (let c = 0; c < cols; c++) {
      const n = Math.sin(c * 12.9898 + seed) * 43758.5453;
      const frac = n - Math.floor(n);
      colDelay[c] = frac * 0.16;
      colSpeed[c] = 0.96 + (1 - frac) * 0.14;
    }

    // 2. Generate 10 randomized jagged radial crack rays + secondary micro-branches
    const rayCount = 10;
    const steps = 16;
    const rays: Point[][] = [];
    const subCracks: Point[][] = [];
    const angles: number[] = [];

    for (let k = 0; k < rayCount; k++) {
      const baseAngle = (k / rayCount) * Math.PI * 2 - Math.PI * 0.5;
      const jitterAngle = baseAngle + (Math.random() - 0.5) * (Math.PI / rayCount) * 0.75;
      angles.push(jitterAngle);

      const dirX = Math.cos(jitterAngle);
      const dirY = Math.sin(jitterAngle);
      const perpX = -dirY;
      const perpY = dirX;

      const pts: Point[] = [{ x: cx, y: cy }];
      let lateral = 0;
      for (let s = 1; s <= steps; s++) {
        const dist = (s / steps) * maxRadius;
        lateral = lateral * 0.72 + (Math.random() - 0.5) * (cell * 4.5);
        const px = cx + dirX * dist + perpX * lateral;
        const py = cy + dirY * dist + perpY * lateral;
        pts.push({ x: px, y: py });

        // Spawn secondary branching fracture forks
        if (s >= 3 && s <= 11 && Math.random() < 0.38) {
          const forkAngle = jitterAngle + (Math.random() < 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.45);
          const fPts: Point[] = [{ x: px, y: py }];
          let fx = px;
          let fy = py;
          const forkSteps = 4 + Math.floor(Math.random() * 4);
          for (let fs = 0; fs < forkSteps; fs++) {
            const stepLen = cell * (2.5 + Math.random() * 2.5);
            const wobble = (Math.random() - 0.5) * 0.5;
            fx += Math.cos(forkAngle + wobble) * stepLen;
            fy += Math.sin(forkAngle + wobble) * stepLen;
            fPts.push({ x: fx, y: fy });
          }
          subCracks.push(fPts);
        }
      }
      rays.push(pts);
    }

    // 3. Build 10 seamless true-black fracture shards bounded by the jagged rays
    const shards: FractureShard[] = [];
    for (let k = 0; k < rayCount; k++) {
      const nextK = (k + 1) % rayCount;
      const poly: Point[] = [{ x: cx, y: cy }];
      for (let s = 1; s <= steps; s++) poly.push(rays[k][s]);
      for (let s = steps; s >= 1; s--) poly.push(rays[nextK][s]);

      let midAngle = (angles[k] + angles[nextK]) * 0.5;
      if (nextK === 0) midAngle += Math.PI;

      shards.push({
        points: poly,
        dirX: Math.cos(midAngle),
        dirY: Math.sin(midAngle),
        rotSpeed: (Math.random() - 0.5) * 0.34,
        speedScale: 0.85 + Math.random() * 0.45,
      });
    }

    let didBlackout = false;
    const triggerBlackoutOnce = () => {
      if (didBlackout) return;
      didBlackout = true;
      blackoutCbRef.current?.();
    };

    const durationMs = 1180;
    const start = performance.now();
    let rafId = 0;

    const drawPixelCrackPath = (pts: Point[], maxSegFloat: number, glowWidth: number) => {
      const fullSegs = Math.floor(maxSegFloat);
      const frac = maxSegFloat - fullSegs;

      for (let i = 0; i < Math.min(pts.length - 1, fullSegs + 1); i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const segT = i < fullSegs ? 1 : frac;
        const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        const pixelSteps = Math.max(1, Math.ceil((dist * segT) / (cell * 0.75)));

        for (let st = 0; st <= pixelSteps; st++) {
          const u = (st / pixelSteps) * segT;
          const rawX = p0.x + (p1.x - p0.x) * u;
          const rawY = p0.y + (p1.y - p0.y) * u;
          const gx = Math.round(rawX / cell) * cell;
          const gy = Math.round(rawY / cell) * cell;

          // Outer accent glow block
          ctx.fillStyle = accent;
          ctx.fillRect(
            gx - glowWidth * cell * 0.5,
            gy - glowWidth * cell * 0.5,
            cell * glowWidth,
            cell * glowWidth
          );
          // White-hot inner fracture core
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(gx, gy, cell, cell);
        }
      }
    };

    const render = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      ctx.clearRect(0, 0, width, height);

      // STAGE 1 (0.00 -> 0.30): True-black pixels fall from top to bottom over the OLD screen
      if (t < 0.3) {
        const s1 = t / 0.3;
        for (let c = 0; c < cols; c++) {
          const frontNy = (s1 * 1.24 - colDelay[c]) * colSpeed[c];
          if (frontNy <= 0) continue;

          const solidRows = Math.min(rows, Math.floor(frontNy * rows));
          if (solidRows > 0) {
            ctx.fillStyle = '#000000';
            ctx.fillRect(c * cell, 0, cell + 0.5, solidRows * cell);
          }

          for (let extra = 0; extra < 4; extra++) {
            const r = solidRows + extra;
            if (r >= rows) break;
            const hash = ((r * 73856093) ^ (c * 19349663) ^ Math.floor(seed)) & 15;
            if (hash < 10 - extra * 2) {
              ctx.fillStyle = hash === 0 ? accent : hash === 1 ? '#ffffff' : '#000000';
              ctx.fillRect(c * cell, r * cell, cell, cell);
            }
          }
        }
        rafId = requestAnimationFrame(render);
        return;
      }

      // Screen is now 100% covered in true black -> swap to NEW screen underneath!
      triggerBlackoutOnce();

      // STAGE 2 (0.30 -> 0.55): Jagged lightning cracks & branches erupt from center across true black
      if (t < 0.55) {
        const s2 = (t - 0.3) / 0.25;
        const easedCrack = 1 - Math.pow(1 - s2, 2);

        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);

        const rayProgress = easedCrack * steps;
        for (let k = 0; k < rayCount; k++) {
          drawPixelCrackPath(rays[k], rayProgress, 1.8);
        }

        if (s2 > 0.22) {
          const branchProgress = ((s2 - 0.22) / 0.78) * 7;
          for (const branch of subCracks) {
            drawPixelCrackPath(branch, branchProgress, 1.2);
          }
        }

        // Center impact flash
        const coreSize = Math.round((1 + easedCrack * 3) * cell);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - coreSize * 0.5, cy - coreSize * 0.5, coreSize, coreSize);

        rafId = requestAnimationFrame(render);
        return;
      }

      // STAGE 3 (0.55 -> 1.00): Fractured true-black shards split open & fall away, revealing the NEW scene
      const s3 = (t - 0.55) / 0.45;
      const accel = Math.pow(s3, 1.65);

      for (const shard of shards) {
        const push = accel * maxRadius * 1.18 * shard.speedScale;
        const gravity = Math.pow(s3, 2.2) * (height * 0.45);
        const tx = shard.dirX * push;
        const ty = shard.dirY * push + gravity;
        const rot = shard.rotSpeed * accel;

        ctx.save();
        ctx.translate(cx + tx, cy + ty);
        ctx.rotate(rot);
        ctx.translate(-cx, -cy);

        ctx.beginPath();
        ctx.moveTo(shard.points[0].x, shard.points[0].y);
        for (let i = 1; i < shard.points.length; i++) {
          ctx.lineTo(shard.points[i].x, shard.points[i].y);
        }
        ctx.closePath();

        // Opaque true-black shard interior
        ctx.fillStyle = '#000000';
        ctx.fill();

        // Glowing jagged fracture rim along separating shard edges
        ctx.lineJoin = 'miter';
        ctx.lineWidth = Math.max(2, cell * 0.7 * (1 - s3 * 0.6));
        ctx.strokeStyle = accent;
        ctx.stroke();

        ctx.lineWidth = Math.max(1, cell * 0.25 * (1 - s3 * 0.7));
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.restore();
      }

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