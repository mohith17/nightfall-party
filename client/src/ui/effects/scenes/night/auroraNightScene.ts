import { SceneRenderContext } from '../sceneTypes';

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hash2D(ix: number, iy: number, seed: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number, seed: number): number {
  let val = 0;
  let amp = 0.52;
  let freq = 1;
  for (let o = 0; o < 4; o++) {
    val += amp * valueNoise2D(x * freq, y * freq, seed + o * 19);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

function ridgedNoise1D(x: number, seed: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  for (let o = 0; o < 4; o++) {
    const n = valueNoise2D(x * freq, 0.5, seed + o * 31);
    const ridge = 1 - Math.abs(n * 2 - 1);
    sum += ridge * ridge * amp;
    freq *= 2.15;
    amp *= 0.48;
  }
  return sum;
}

function getShoreHorizonY(nx: number, h: number): number {
  const bayCurve = Math.sin(nx * Math.PI) * 0.028;
  const ripple = Math.sin(nx * 8.5 + 0.4) * 0.006;
  return h * (0.515 + bayCurve + ripple);
}

let cachedBackdrop: HTMLCanvasElement | null = null;
let cachedKey = '';

function paintOrganicBorealPine(
  ctx: CanvasRenderingContext2D,
  tx: number,
  baseY: number,
  treeH: number,
  seed: number,
  layerShade: number
): void {
  const trunkW = Math.max(1.2, treeH * 0.036);
  ctx.fillStyle = layerShade === 0 ? '#071324' : '#030812';
  ctx.fillRect(tx - trunkW * 0.5, baseY - treeH * 0.9, trunkW, treeH * 0.92);

  // Crown tip
  const tipCol = layerShade === 0 ? '#0e243d' : '#061322';
  ctx.fillStyle = tipCol;
  ctx.beginPath();
  ctx.moveTo(tx, baseY - treeH);
  ctx.lineTo(tx - treeH * 0.045, baseY - treeH * 0.88);
  ctx.lineTo(tx + treeH * 0.045, baseY - treeH * 0.88);
  ctx.closePath();
  ctx.fill();

  // Snow tip
  ctx.fillStyle = layerShade === 0 ? 'rgba(186, 230, 253, 0.45)' : 'rgba(224, 242, 254, 0.72)';
  ctx.fillRect(tx - 0.7, baseY - treeH, 1.4, 2);

  const boughTiers = Math.max(9, Math.round(treeH / 3.2));
  for (let b = 0; b < boughTiers; b++) {
    const u = b / boughTiers;
    const by = baseY - treeH * (0.1 + (1 - u) * 0.8);
    const widthVar = 0.74 + seededUnit(seed + b * 7) * 0.52;
    const maxSpan = (0.065 + Math.pow(u, 0.84) * 0.25) * treeH * widthVar;
    const droop = (1.0 + u * 3.8) * (0.85 + seededUnit(seed + b * 11) * 0.4);

    // Draw organic multi-tuft foliage mass per tier rather than thin stick lines
    for (const side of [-1, 1]) {
      const sideSpan = maxSpan * (0.82 + seededUnit(seed + b * 5 + side) * 0.36);
      const endX = tx + side * sideSpan;
      const endY = by + droop;

      // Deep shadow foliage cluster
      ctx.fillStyle = layerShade === 0 ? '#0b1e34' : '#050f1c';
      ctx.beginPath();
      ctx.moveTo(tx, by - droop * 0.45);
      ctx.quadraticCurveTo(tx + side * sideSpan * 0.55, by - droop * 0.15, endX, endY);
      ctx.lineTo(tx + side * sideSpan * 0.72, endY + 1.8);
      ctx.lineTo(tx, by + 1.6);
      ctx.closePath();
      ctx.fill();

      // Secondary hanging needle tufts
      const tufts = Math.max(3, Math.round(sideSpan / 3.2));
      for (let t = 1; t <= tufts; t++) {
        const tu = t / (tufts + 1);
        const fx = tx + side * sideSpan * tu;
        const fy = by + droop * tu * tu;
        const r = (1.1 + u * 1.6) * (0.7 + seededUnit(seed + b * 17 + t * side) * 0.55);

        ctx.fillStyle = layerShade === 0 ? '#112a46' : '#091b2e';
        ctx.beginPath();
        ctx.arc(fx, fy + 0.6, r, 0, Math.PI * 2);
        ctx.fill();

        // Soft snow pillow resting on upper side of bough
        if (u < 0.88 && seededUnit(seed + b * 23 + t) > 0.25) {
          ctx.fillStyle =
            layerShade === 0 ? 'rgba(147, 197, 253, 0.32)' : 'rgba(203, 213, 225, 0.58)';
          ctx.beginPath();
          ctx.ellipse(fx, fy - r * 0.45, r * 0.85, r * 0.38, side * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawRealisticIceCrack(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  depth: number
): void {
  const segs = depth === 0 ? 22 : 12;
  let prevX = x0;
  let prevY = y0;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const perpX = -dy / Math.max(1, len);
  const perpY = dx / Math.max(1, len);

  for (let s = 1; s <= segs; s++) {
    const u = s / segs;
    const envelope = Math.sin(u * Math.PI);
    const jitter = (seededUnit(seed + s * 13) - 0.5) * (len * 0.055) * envelope;
    const nx = x0 + dx * u + perpX * jitter;
    const ny = y0 + dy * u + perpY * jitter;
    const taper = depth === 0 ? 1 - u * 0.45 : (1 - u * 0.7) * 0.65;

    // 1. Subsurface glacial ice wall refraction (gives 3D thickness to the crack!)
    if (depth === 0) {
      ctx.strokeStyle = `rgba(34, 211, 238, ${(0.18 * taper).toFixed(3)})`;
      ctx.lineWidth = 3.2 * taper;
      ctx.beginPath();
      ctx.moveTo(prevX, prevY + 1.4);
      ctx.lineTo(nx, ny + 1.4);
      ctx.stroke();
    }

    // 2. Dark abyssal fissure
    ctx.strokeStyle = `rgba(2, 8, 20, ${(0.78 * taper).toFixed(3)})`;
    ctx.lineWidth = (depth === 0 ? 1.5 : 0.9) * taper;
    ctx.beginPath();
    ctx.moveTo(prevX, prevY + 0.5);
    ctx.lineTo(nx, ny + 0.5);
    ctx.stroke();

    // 3. Razor-sharp crystalline frost edge
    ctx.strokeStyle = `rgba(224, 242, 254, ${(0.72 * taper).toFixed(3)})`;
    ctx.lineWidth = (depth === 0 ? 0.95 : 0.65) * taper;
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    // Secondary hairline stress fractures
    if (depth === 0 && (s === 5 || s === 11 || s === 16)) {
      const side = s === 11 ? -1 : 1;
      const forkLen = len * (0.22 + seededUnit(seed + s) * 0.14);
      const ang = Math.atan2(dy, dx) + side * (0.48 + seededUnit(seed + s * 3) * 0.25);
      drawRealisticIceCrack(
        ctx,
        nx,
        ny,
        nx + Math.cos(ang) * forkLen,
        ny + Math.sin(ang) * forkLen,
        seed + s * 47,
        1
      );
    }

    prevX = nx;
    prevY = ny;
  }
}

function paintSnowBoulder(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  rx: number,
  ry: number,
  seed: number
): void {
  // Soft shadow cast onto snowbank
  const sh = ctx.createRadialGradient(bx + rx * 0.15, by + ry * 0.3, 1, bx + rx * 0.15, by + ry * 0.3, rx * 1.3);
  sh.addColorStop(0, 'rgba(6, 17, 36, 0.72)');
  sh.addColorStop(1, 'rgba(6, 17, 36, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(bx + rx * 0.15, by + ry * 0.3, rx * 1.3, ry * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Craggy dark basalt rock body
  ctx.fillStyle = '#0c1b33';
  ctx.beginPath();
  const pts = 12;
  for (let i = 0; i <= pts; i++) {
    const ang = Math.PI + (i / pts) * Math.PI;
    const jitter = 0.82 + seededUnit(seed + i * 7) * 0.32;
    const px = bx + Math.cos(ang) * rx * jitter;
    const py = by + ry * 0.2 + Math.sin(ang) * ry * jitter;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Snow cap resting on top of boulder
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  for (let i = 1; i < pts; i++) {
    const ang = Math.PI + (i / pts) * Math.PI;
    const jitter = 0.84 + seededUnit(seed + i * 7) * 0.3;
    const px = bx + Math.cos(ang) * rx * jitter;
    const py = by + ry * 0.18 + Math.sin(ang) * ry * jitter;
    if (i === 1) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.quadraticCurveTo(bx, by - ry * 0.15, bx - rx * 0.85, by + ry * 0.08);
  ctx.closePath();
  ctx.fill();
}

function buildStaticAuroraBackdrop(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;

  // 1. Deep Polar Zenith-to-Horizon Sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.56);
  skyGrad.addColorStop(0, '#02040b');
  skyGrad.addColorStop(0.45, '#061126');
  skyGrad.addColorStop(0.85, '#0d2445');
  skyGrad.addColorStop(1, '#163661');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.58);

  // Subtle Diagonal Polar Milky Way
  ctx.save();
  ctx.translate(w * 0.72, h * 0.15);
  ctx.rotate(0.46);
  const mwGrad = ctx.createLinearGradient(0, -h * 0.15, 0, h * 0.15);
  mwGrad.addColorStop(0, 'rgba(147, 197, 253, 0)');
  mwGrad.addColorStop(0.5, 'rgba(186, 214, 255, 0.14)');
  mwGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
  ctx.fillStyle = mwGrad;
  ctx.fillRect(-w * 0.6, -h * 0.15, w * 1.2, h * 0.3);

  for (let s = 0; s < 320; s++) {
    const mx = (seededUnit(s * 5 + 1) - 0.5) * w * 0.9;
    const my = (seededUnit(s * 5 + 2) - 0.5) * h * 0.24;
    ctx.fillStyle = 'rgba(219, 234, 254, 0.42)';
    ctx.fillRect(mx, my, 1, 1);
  }
  ctx.restore();

  // 2. Multi-Layered Ridged Alpine Mountain Range (No Flat Triangles)
  // Far misty mountain ridge
  ctx.fillStyle = '#102442';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.55);
  for (let x = 0; x <= w; x += 2) {
    const nx = x / w;
    const valleyDip = 1 - Math.exp(-Math.pow((nx - 0.5) / 0.18, 2)) * 0.45;
    const ridge = ridgedNoise1D(nx * 4.2, 11) * h * 0.14 * valleyDip;
    ctx.lineTo(x, h * 0.48 - ridge);
  }
  ctx.lineTo(w, h * 0.55);
  ctx.closePath();
  ctx.fill();

  // Midground craggy snow-capped massifs with sunlit/aurora-lit facets
  const baseLineY = h * 0.54;
  for (let x = 0; x < w; x += 2) {
    const nx = x / w;
    const fjordDip = 1 - Math.exp(-Math.pow((nx - 0.5) / 0.15, 2)) * 0.62;
    const r0 = ridgedNoise1D(nx * 5.4, 29);
    const r1 = ridgedNoise1D((nx + 0.004) * 5.4, 29);
    const slope = r1 - r0; // > 0 means facing left (lit), < 0 means facing right (shadow)
    const peakH = r0 * h * 0.165 * fjordDip + h * 0.025;
    const topY = baseLineY - peakH;

    // Rock face color modulated by slope orientation & snow accumulation
    const isLitSlope = slope > -0.002;
    const snowLine = r0 > 0.48;
    if (snowLine && isLitSlope) {
      ctx.fillStyle = '#335885';
    } else if (snowLine) {
      ctx.fillStyle = '#193559';
    } else if (isLitSlope) {
      ctx.fillStyle = '#132a4a';
    } else {
      ctx.fillStyle = '#09172e';
    }
    ctx.fillRect(x, topY, 2, baseLineY - topY + 2);
  }

  // Soft Glacial Valley Fog Separating Mountains & Treeline
  const valleyFog = ctx.createLinearGradient(0, h * 0.45, 0, h * 0.55);
  valleyFog.addColorStop(0, 'rgba(147, 197, 253, 0)');
  valleyFog.addColorStop(0.55, 'rgba(186, 230, 253, 0.22)');
  valleyFog.addColorStop(1, 'rgba(12, 32, 56, 0)');
  ctx.fillStyle = valleyFog;
  ctx.fillRect(0, h * 0.45, w, h * 0.1);

  // 3. Two Depth Layers of Organic Snow-Dusted Boreal Pines
  // Back distant forest bank
  const backTreeCount = Math.max(68, Math.round(w / 11));
  for (let i = 0; i < backTreeCount; i++) {
    const nx = (i + seededUnit(i * 3 + 1) * 0.8) / backTreeCount;
    const edgeWeight = Math.pow(Math.abs(nx - 0.5) * 2, 1.35);
    const baseY = getShoreHorizonY(nx, h) + 1;
    const treeH = h * (0.025 + edgeWeight * 0.095 + seededUnit(i * 3 + 2) * 0.03);
    paintOrganicBorealPine(ctx, nx * w, baseY, treeH, i * 19 + 7, 0);
  }

  // Foreground flanking conifer groves (framing left and right shores)
  const fgTreeCount = Math.max(46, Math.round(w / 16));
  const fgTrees: { x: number; baseY: number; treeH: number; seed: number }[] = [];
  for (let i = 0; i < fgTreeCount; i++) {
    const nx = (i + seededUnit(i * 5 + 3) * 0.85) / fgTreeCount;
    // Leave open central fjord view
    if (nx > 0.36 && nx < 0.64 && seededUnit(i * 5 + 4) > 0.22) continue;
    const edgeWeight = Math.pow(Math.abs(nx - 0.5) * 2, 1.55);
    const baseY = getShoreHorizonY(nx, h) + 3 + seededUnit(i * 5 + 5) * 4;
    const treeH = h * (0.04 + edgeWeight * 0.175 + seededUnit(i * 5 + 6) * 0.05);
    fgTrees.push({ x: nx * w, baseY, treeH, seed: i * 37 + 13 });
  }
  fgTrees.sort((a, b) => a.baseY - b.baseY);
  for (const t of fgTrees) {
    paintOrganicBorealPine(ctx, t.x, t.baseY, t.treeH, t.seed, 1);
  }

  // 4. Translucent Frozen Glacial Ice Lake Surface
  const iceTop = Math.floor(h * 0.52);
  const iceGrad = ctx.createLinearGradient(0, iceTop, 0, h);
  iceGrad.addColorStop(0, '#061529');
  iceGrad.addColorStop(0.35, '#0a2240');
  iceGrad.addColorStop(0.75, '#0f3057');
  iceGrad.addColorStop(1, '#153e6e');
  ctx.fillStyle = iceGrad;
  ctx.fillRect(0, iceTop, w, h - iceTop);

  // Subtle inverted treeline & mountain shadow reflection in upper glacial ice
  for (let x = 0; x < w; x += 2) {
    const nx = x / w;
    const edgeWeight = Math.pow(Math.abs(nx - 0.5) * 2, 1.4);
    const reflH = h * (0.02 + edgeWeight * 0.085);
    ctx.fillStyle = 'rgba(3, 10, 22, 0.42)';
    ctx.fillRect(x, iceTop, 2, reflH);
  }

  // Smooth subsurface glacial ice depth variations & trapped frozen bubbles
  for (let py = iceTop; py < h; py += 2) {
    const depth = (py - iceTop) / Math.max(1, h - iceTop);
    for (let px = 0; px < w; px += 2) {
      const n = fbm2D(px * 0.016, py * 0.036, 71);
      if (n > 0.6) {
        ctx.fillStyle = `rgba(125, 211, 252, ${(0.04 + depth * 0.07).toFixed(3)})`;
        ctx.fillRect(px, py, 2, 2);
      } else if (n < 0.34) {
        ctx.fillStyle = 'rgba(3, 11, 24, 0.22)';
        ctx.fillRect(px, py, 2, 2);
      }
    }
  }

  // Tiny trapped white-cyan frost bubbles in foreground ice
  for (let b = 0; b < 95; b++) {
    const bx = seededUnit(b * 7 + 1) * w;
    const depth = Math.pow(seededUnit(b * 7 + 2), 0.7);
    const by = iceTop + (0.28 + depth * 0.7) * (h - iceTop);
    const r = 0.6 + depth * 1.4;
    ctx.fillStyle = `rgba(224, 242, 254, ${(0.18 + depth * 0.35).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(bx, by, r * 1.4, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Natural 3D Beveled Glacial Ice Fractures
  drawRealisticIceCrack(ctx, w * 0.12, h, w * 0.41, h * 0.65, 17, 0);
  drawRealisticIceCrack(ctx, w * 0.41, h * 0.65, w * 0.71, h * 0.57, 29, 0);
  drawRealisticIceCrack(ctx, w * 0.86, h, w * 0.55, h * 0.71, 43, 0);
  drawRealisticIceCrack(ctx, w * 0.26, h * 0.88, w * 0.51, h * 0.81, 61, 1);

  // 5. Foreground Snowbanks & Snow-Capped Shoreline Boulders
  ctx.fillStyle = '#3c5a80';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.84);
  ctx.quadraticCurveTo(w * 0.16, h * 0.86, w * 0.28, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#6485ad';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.86);
  ctx.quadraticCurveTo(w * 0.14, h * 0.88, w * 0.24, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#3c5a80';
  ctx.beginPath();
  ctx.moveTo(w, h * 0.83);
  ctx.quadraticCurveTo(w * 0.82, h * 0.86, w * 0.7, h);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#6485ad';
  ctx.beginPath();
  ctx.moveTo(w, h * 0.85);
  ctx.quadraticCurveTo(w * 0.84, h * 0.88, w * 0.74, h);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  paintSnowBoulder(ctx, w * 0.08, h * 0.88, w * 0.032, h * 0.028, 101);
  paintSnowBoulder(ctx, w * 0.16, h * 0.93, w * 0.022, h * 0.02, 107);
  paintSnowBoulder(ctx, w * 0.91, h * 0.87, w * 0.035, h * 0.03, 113);
  paintSnowBoulder(ctx, w * 0.82, h * 0.92, w * 0.024, h * 0.02, 127);

  return canvas;
}

export function drawAuroraNightScene({
  ctx,
  w,
  h,
  timeSec,
  pointer,
}: SceneRenderContext): void {
  const key = `${w}x${h}`;
  if (!cachedBackdrop || cachedKey !== key) {
    cachedBackdrop = buildStaticAuroraBackdrop(w, h);
    cachedKey = key;
  }

  // 1. Blit Cached 4K Arctic Backdrop
  ctx.drawImage(cachedBackdrop, 0, 0);

  const solarWind = (pointer.x - 0.5) * 32;
  const cursorX = pointer.x * w;
  const cursorY = pointer.y * h;

  // 2. Crisp Twinkling Polar Stars
  const starCount = w < 480 ? 85 : 150;
  for (let i = 0; i < starCount; i++) {
    const sx = seededUnit(i * 3 + 101) * w;
    const sy = seededUnit(i * 3 + 102) * (h * 0.42);
    const pulse = Math.sin(timeSec * (1.7 + (i % 4) * 0.4) + i * 1.9);
    if (pulse < -0.25) continue;

    ctx.fillStyle = pulse > 0.55 ? '#ffffff' : 'rgba(186, 230, 253, 0.72)';
    ctx.fillRect(sx, sy, 1, 1);

    if (i % 18 === 0 && pulse > 0.52) {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.fillRect(sx - 2, sy, 5, 1);
      ctx.fillRect(sx, sy - 2, 1, 5);
    }
  }

  // 3. Random 1–2 Shooting Stars
  const cycleLen = 6.0;
  const cycleIdx = Math.floor(timeSec / cycleLen);
  const cycleT = timeSec - cycleIdx * cycleLen;
  const burstCount = 1 + (Math.abs(Math.floor(Math.sin(cycleIdx * 71.3) * 100)) % 2);
  for (let s = 0; s < burstCount; s++) {
    const delay = 0.45 + s * 0.85 + seededUnit(cycleIdx * 13 + s) * 0.6;
    const dur = 0.78;
    const localT = cycleT - delay;
    if (localT < 0 || localT > dur) continue;

    const p = localT / dur;
    const ease = 1 - Math.pow(1 - p, 1.6);
    const fade = Math.sin(p * Math.PI);
    const startX = w * (0.18 + seededUnit(cycleIdx * 19 + s * 3) * 0.64);
    const startY = h * (0.04 + seededUnit(cycleIdx * 19 + s * 3 + 1) * 0.13);
    const dir = startX > w * 0.5 ? -1 : 1;
    const hx = startX + dir * w * 0.2 * ease;
    const hy = startY + h * 0.11 * ease;
    const tx = startX + dir * w * 0.2 * Math.max(0, ease - 0.26);
    const ty = startY + h * 0.11 * Math.max(0, ease - 0.26);

    const grad = ctx.createLinearGradient(tx, ty, hx, hy);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
    grad.addColorStop(1, `rgba(255, 255, 255, ${(fade * 0.94).toFixed(3)})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(hx, hy);
    ctx.stroke();
  }

  // 4. Soft Atmospheric Aurora Sky Bloom
  const skyBloom = ctx.createRadialGradient(
    w * 0.5 + solarWind * 0.6,
    h * 0.24,
    10,
    w * 0.5 + solarWind * 0.6,
    h * 0.24,
    w * 0.48
  );
  skyBloom.addColorStop(0, 'rgba(52, 211, 153, 0.18)');
  skyBloom.addColorStop(0.5, 'rgba(34, 211, 238, 0.08)');
  skyBloom.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = skyBloom;
  ctx.fillRect(0, 0, w, h * 0.52);

  // 5. Silky Multi-Layered Aurora Borealis Curtains (1px Vertical Striated Ribbons)
  const curtains = [
    {
      baseY: h * 0.29,
      amp: h * 0.058,
      freq: 0.011,
      speed: 0.78,
      height: h * 0.22,
      lowCol: [74, 222, 128],   // Luminous emerald-lime border
      midCol: [34, 211, 238],   // Glacial cyan curtain
      topCol: [168, 85, 247],   // Polar violet crown
      alpha: 0.65,
    },
    {
      baseY: h * 0.22,
      amp: h * 0.048,
      freq: 0.015,
      speed: -0.62,
      height: h * 0.18,
      lowCol: [52, 211, 153],   // Emerald
      midCol: [56, 189, 248],   // Sky cyan
      topCol: [217, 70, 239],   // Magenta-violet
      alpha: 0.5,
    },
    {
      baseY: h * 0.34,
      amp: h * 0.036,
      freq: 0.009,
      speed: 0.52,
      height: h * 0.14,
      lowCol: [110, 231, 183],  // Mint glow
      midCol: [45, 212, 191],   // Teal
      topCol: [129, 140, 248],  // Indigo
      alpha: 0.45,
    },
  ];

// Wider overlapping aurora ribbons cut per-frame gradient allocations by ~70% while looking silkier
  const colStep = w < 480 ? 6 : 5;
  for (let c = 0; c < curtains.length; c++) {
    const rib = curtains[c];
    for (let x = 0; x < w; x += colStep) {
      const wave =
        Math.sin(x * rib.freq + timeSec * rib.speed + c * 1.4) * rib.amp +
        Math.cos(x * rib.freq * 2.2 - timeSec * 0.48) * (rib.amp * 0.42);
      const bottomY = rib.baseY + wave;

      // Gossamer vertical ray striations
      const striation =
        0.52 +
        0.48 *
          Math.sin(x * 0.07 + timeSec * (1.9 + c * 0.35)) *
          Math.cos(x * 0.028 - timeSec * 1.1);
      const rayH = rib.height * (0.65 + 0.55 * striation);
      const topY = Math.max(2, bottomY - rayH);
      const a = rib.alpha * (0.55 + 0.65 * striation);

      const rayGrad = ctx.createLinearGradient(0, bottomY, 0, topY);
      rayGrad.addColorStop(0, `rgba(${rib.lowCol[0]}, ${rib.lowCol[1]}, ${rib.lowCol[2]}, 0)`);
      rayGrad.addColorStop(
        0.12,
        `rgba(${rib.lowCol[0]}, ${rib.lowCol[1]}, ${rib.lowCol[2]}, ${Math.min(0.95, a).toFixed(3)})`
      );
      rayGrad.addColorStop(
        0.48,
        `rgba(${rib.midCol[0]}, ${rib.midCol[1]}, ${rib.midCol[2]}, ${(a * 0.62).toFixed(3)})`
      );
      rayGrad.addColorStop(
        0.82,
        `rgba(${rib.topCol[0]}, ${rib.topCol[1]}, ${rib.topCol[2]}, ${(a * 0.26).toFixed(3)})`
      );
      rayGrad.addColorStop(1, `rgba(${rib.topCol[0]}, ${rib.topCol[1]}, ${rib.topCol[2]}, 0)`);

      ctx.fillStyle = rayGrad;
      ctx.fillRect(x + solarWind * (0.25 + c * 0.14), topY, colStep + 1.2, bottomY - topY);
    }
  }

  // 6. Glassy Vertical Aurora Reflections Across the Frozen Ice Lake
  const iceTop = h * 0.54;
  const reflCols = w < 480 ? 26 : 44;
  for (let r = 0; r < reflCols; r++) {
    const u = (r + 0.5) / reflCols;
    const rx = w * (0.14 + u * 0.72) + Math.sin(timeSec * 0.9 + r * 0.7) * 6 + solarWind * 0.35;
    const waveMod = 0.5 + 0.5 * Math.sin(u * Math.PI * 3.2 + timeSec * 0.85);
    const reflLen = (h - iceTop) * (0.35 + waveMod * 0.55);
    const alpha = 0.045 + waveMod * 0.065;

    const rGrad = ctx.createLinearGradient(0, iceTop, 0, iceTop + reflLen);
    rGrad.addColorStop(0, `rgba(74, 222, 128, ${alpha.toFixed(3)})`);
    rGrad.addColorStop(0.45, `rgba(34, 211, 238, ${(alpha * 0.75).toFixed(3)})`);
    rGrad.addColorStop(0.8, `rgba(168, 85, 247, ${(alpha * 0.35).toFixed(3)})`);
    rGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');

    ctx.fillStyle = rGrad;
    ctx.fillRect(rx - 5, iceTop, 10, reflLen);
  }

  // 7. Interactive Diamond-Dust Ice Crystals Swirling Near Cursor
  const dustCount = w < 480 ? 22 : 38;
  for (let d = 0; d < dustCount; d++) {
    const baseDx = seededUnit(d * 5 + 301) * w;
    const baseDy = h * 0.45 + seededUnit(d * 5 + 302) * (h * 0.52);
    let dx =
      (((baseDx + Math.sin(timeSec * 0.65 + d * 1.7) * 18 + solarWind * 0.4) % w) + w) % w;
    let dy = baseDy + Math.cos(timeSec * 0.8 + d * 1.3) * 7;

    const dist = Math.hypot(dx - cursorX, dy - cursorY);
    if (dist < w * 0.13) {
      const pull = (1 - dist / (w * 0.13)) * 10;
      dx += Math.cos(timeSec * 2 + d) * pull;
      dy += Math.sin(timeSec * 2 + d) * pull;
    }

    const glint = Math.sin(timeSec * 3.1 + d * 2.4);
    if (glint > 0.15) {
      ctx.fillStyle = d % 2 === 0 ? 'rgba(167, 243, 208, 0.85)' : 'rgba(224, 242, 254, 0.85)';
      ctx.fillRect(dx, dy, 1.2, 1.2);
    }
  }
}