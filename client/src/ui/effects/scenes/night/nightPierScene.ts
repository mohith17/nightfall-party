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

let cachedBackdrop: HTMLCanvasElement | null = null;
let cachedKey = '';

function paintWispyNightCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
): void {
  const x0 = Math.max(0, Math.floor(cx - rx * 1.45));
  const x1 = Math.min(ctx.canvas.width, Math.ceil(cx + rx * 1.45));
  const y0 = Math.max(0, Math.floor(cy - ry * 1.45));
  const y1 = Math.min(ctx.canvas.height, Math.ceil(cy + ry * 1.35));

  for (let py = y0; py < y1; py++) {
    const ny = (py - cy) / Math.max(1, ry);
    for (let px = x0; px < x1; px++) {
      const nx = (px - cx) / Math.max(1, rx);
      const radial = Math.hypot(nx * 0.9, ny > 0 ? ny * 1.45 : ny * 0.95);
      if (radial > 1.3) continue;

      const detail = fbm2D(px * 0.048, py * 0.068, seed);
      const density = 1.0 - radial + (detail - 0.47) * 0.92;
      if (density <= 0.04) continue;

      const shade = density - ny * 0.36;
      const alpha = Math.min(0.86, density * 1.6);
      if (shade > 0.58) {
        ctx.fillStyle = `rgba(148, 178, 224, ${alpha.toFixed(2)})`;
      } else if (shade > 0.38) {
        ctx.fillStyle = `rgba(68, 96, 152, ${alpha.toFixed(2)})`;
      } else {
        ctx.fillStyle = `rgba(22, 38, 76, ${alpha.toFixed(2)})`;
      }
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

function paintEarthshineCrescentMoon(
  ctx: CanvasRenderingContext2D,
  moonX: number,
  moonY: number,
  moonR: number
): void {
  // 1. Wide atmospheric halo
  const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 4.8);
  halo.addColorStop(0, 'rgba(224, 231, 255, 0.56)');
  halo.addColorStop(0.32, 'rgba(129, 140, 248, 0.2)');
  halo.addColorStop(0.7, 'rgba(59, 130, 246, 0.06)');
  halo.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 4.8, 0, Math.PI * 2);
  ctx.fill();

  // 2. Subtle Earthshine dark side of the lunar sphere (looks real, not a black hole!)
  ctx.fillStyle = 'rgba(26, 48, 94, 0.48)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 0.98, 0, Math.PI * 2);
  ctx.fill();

  // 3. Crisp illuminated crescent cut onto an offscreen canvas so sky shows cleanly behind it
  const size = Math.ceil(moonR * 3);
  const mc = document.createElement('canvas');
  mc.width = size;
  mc.height = size;
  const mctx = mc.getContext('2d');
  if (mctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    mctx.fillStyle = '#f8fafc';
    mctx.beginPath();
    mctx.arc(cx, cy, moonR, 0, Math.PI * 2);
    mctx.fill();

    mctx.globalCompositeOperation = 'destination-out';
    mctx.beginPath();
    mctx.arc(cx + moonR * 0.46, cy - moonR * 0.22, moonR * 0.88, 0, Math.PI * 2);
    mctx.fill();

    ctx.drawImage(mc, moonX - cx, moonY - cy);
  }
}

function buildStaticPierBackdrop(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  const horizonY = Math.round(h * 0.46);
  // Cinematic off-center boardwalk vanishing point
  const vanishX = Math.round(w * 0.53);

  // 1. Deep Midnight-Indigo Sky & Diagonal Milky Way
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#040817');
  skyGrad.addColorStop(0.52, '#0c1c42');
  skyGrad.addColorStop(1, '#1a356e');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY + 2);

  ctx.save();
  ctx.translate(w * 0.68, horizonY * 0.42);
  ctx.rotate(0.44);
  const mwGrad = ctx.createLinearGradient(0, -h * 0.14, 0, h * 0.14);
  mwGrad.addColorStop(0, 'rgba(129, 140, 248, 0)');
  mwGrad.addColorStop(0.5, 'rgba(165, 195, 255, 0.16)');
  mwGrad.addColorStop(1, 'rgba(129, 140, 248, 0)');
  ctx.fillStyle = mwGrad;
  ctx.fillRect(-w * 0.55, -h * 0.14, w * 1.1, h * 0.28);

  for (let s = 0; s < 300; s++) {
    const mx = (seededUnit(s * 5 + 1) - 0.5) * w * 0.85;
    const my = (seededUnit(s * 5 + 2) - 0.5) * h * 0.22;
    ctx.fillStyle = s % 5 === 0 ? 'rgba(254, 249, 195, 0.55)' : 'rgba(219, 234, 254, 0.45)';
    ctx.fillRect(mx, my, 1, 1);
  }
  ctx.restore();

  // Wispy Painted Night Clouds
  paintWispyNightCloud(ctx, w * 0.3, h * 0.14, w * 0.14, h * 0.045, 21);
  paintWispyNightCloud(ctx, w * 0.78, h * 0.18, w * 0.15, h * 0.048, 43);
  paintWispyNightCloud(ctx, w * 0.11, h * 0.25, w * 0.11, h * 0.036, 67);

  // Realistic Earthshine Crescent Moon
  const moonX = Math.round(w * 0.15);
  const moonY = Math.round(h * 0.14);
  const moonR = Math.max(14, Math.round(Math.min(w, h) * 0.052));
  paintEarthshineCrescentMoon(ctx, moonX, moonY, moonR);

  // 2. Layered Distant Coastal Headlands & Harbor Town Silhouettes
  // Far misty mountain ridge
  ctx.fillStyle = '#0f2247';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= w; x += 3) {
    const nx = x / w;
    const hill = Math.sin(nx * 5.2 + 0.4) * h * 0.032 + Math.cos(nx * 13.0) * h * 0.012;
    ctx.lineTo(x, horizonY - h * 0.035 - hill);
  }
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fill();

  // Closer dark coastal headlands (left & right peninsulas)
  ctx.fillStyle = '#071124';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= w * 0.45; x += 3) {
    const nx = x / w;
    const hill = Math.sin(nx * 9.0) * h * 0.02 + Math.cos(nx * 21.0) * h * 0.008;
    ctx.lineTo(x, horizonY - h * 0.018 - hill);
  }
  ctx.lineTo(w * 0.46, horizonY);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w * 0.58, horizonY);
  for (let x = Math.floor(w * 0.58); x <= w; x += 3) {
    const nx = x / w;
    const hill = Math.sin(nx * 8.5 + 1.1) * h * 0.018 + Math.cos(nx * 19.0) * h * 0.008;
    ctx.lineTo(x, horizonY - h * 0.016 - hill);
  }
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fill();

  // Harbor Town Cottages & Warm Lit Waterfront Promenade
  for (let bx = 10; bx < w - 12; bx += 6) {
    if (Math.abs(bx - vanishX) < w * 0.07) continue;
    if (seededUnit(bx * 11) > 0.35) {
      const bh = 3 + Math.floor(seededUnit(bx * 13) * 5);
      const bw = 4 + Math.floor(seededUnit(bx * 17) * 4);
      ctx.fillStyle = '#050c1a';
      ctx.fillRect(bx, horizonY - bh, bw, bh);
      // Warm golden harbor window lights
      if (seededUnit(bx * 19) > 0.3) {
        ctx.fillStyle = seededUnit(bx * 23) > 0.5 ? '#fde68a' : '#fb923c';
        ctx.fillRect(bx + 1, horizonY - bh + 1, 1.5, 1.5);
      }
    }
  }

  // 3. Deep Calm Harbor Bay Water
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  seaGrad.addColorStop(0, '#0c1d42');
  seaGrad.addColorStop(0.45, '#07122b');
  seaGrad.addColorStop(1, '#040917');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Subtle horizontal harbor water ripples
  for (let wy = horizonY + 2; wy < h; wy += 3) {
    const depth = (wy - horizonY) / Math.max(1, h - horizonY);
    for (let px = 0; px < w; px += 4) {
      const n = fbm2D(px * 0.02, wy * 0.08, 61);
      if (n > 0.6) {
        ctx.fillStyle = `rgba(56, 189, 248, ${(0.04 + depth * 0.06).toFixed(3)})`;
        ctx.fillRect(px, wy, 4, 1);
      }
    }
  }

  // 4. Realistic Perspective Wooden Boardwalk Pier (Off-Center Composition)
  const pierTopHalf = Math.max(8, Math.round(w * 0.016));
  const pierBotLeft = Math.round(w * 0.16);
  const pierBotRight = Math.round(w * 0.92);
  const pierTopLeft = vanishX - pierTopHalf;
  const pierTopRight = vanishX + pierTopHalf;

  // Under-deck timber pilings dipping into the water on the left side
  for (let p = 0; p < 7; p++) {
    const t = (p + 0.5) / 7;
    const easeT = Math.pow(t, 1.35);
    const px = pierTopLeft + (pierBotLeft - pierTopLeft) * easeT;
    const py = horizonY + (h - horizonY) * easeT;
    const pileH = 4 + easeT * 18;
    const pileW = 1.5 + easeT * 4.5;

    ctx.fillStyle = '#090d16';
    ctx.fillRect(px - pileW * 0.5, py, pileW, pileH);
    // Water reflection below piling
    ctx.fillStyle = 'rgba(4, 9, 23, 0.55)';
    ctx.fillRect(px - pileW * 0.5, py + pileH, pileW, pileH * 0.8);
  }

  // Boardwalk deck base shadow
  ctx.fillStyle = '#0f1420';
  ctx.beginPath();
  ctx.moveTo(pierTopLeft, horizonY);
  ctx.lineTo(pierTopRight, horizonY);
  ctx.lineTo(pierBotRight, h);
  ctx.lineTo(pierBotLeft, h);
  ctx.closePath();
  ctx.fill();

  // Perspective-Foreshortened Weathered Wooden Deck Planks + Warm Lamp Light Pools
  const lampSpecs = [
    { t: 0.24, scale: 0.45 },
    { t: 0.5, scale: 0.72 },
    { t: 0.82, scale: 1.0 },
  ];

  const lampCoords = lampSpecs.map((ls) => {
    const easeT = Math.pow(ls.t, 1.25);
    const rx = pierTopRight + (pierBotRight - pierTopRight) * easeT - (3 + easeT * 8);
    const by = horizonY + (h - horizonY) * easeT;
    const topY = by - (h * 0.08 + easeT * h * 0.22);
    return { x: rx, baseY: by, topY, scale: ls.scale, easeT };
  });

  let py = horizonY + 1;
  let plankIdx = 0;
  while (py < h) {
    const depth = (py - horizonY) / Math.max(1, h - horizonY);
    const plankH = Math.max(1.2, 1.2 + depth * 4.8);
    const leftX = pierTopLeft + (pierBotLeft - pierTopLeft) * depth;
    const rightX = pierTopRight + (pierBotRight - pierTopRight) * depth;
    const deckW = rightX - leftX;

    // Individual weathered cedar/oak plank tone
    const toneSeed = seededUnit(plankIdx * 17 + 5);
    const baseR = Math.round(28 + toneSeed * 14);
    const baseG = Math.round(33 + toneSeed * 14);
    const baseB = Math.round(46 + toneSeed * 16);

    ctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    ctx.fillRect(leftX, py, deckW, Math.max(1, plankH - 0.6));

    // Warm golden light pools cast across the wooden planks by each streetlamp
    for (const lc of lampCoords) {
      const dy = Math.abs(py - lc.baseY);
      const maxPoolY = 14 + lc.easeT * 36;
      if (dy < maxPoolY) {
        const yFalloff = 1 - dy / maxPoolY;
        const poolCenterX = lc.x - deckW * 0.28;
        const poolHalfW = deckW * (0.28 + lc.easeT * 0.24);
        const pGrad = ctx.createLinearGradient(
          poolCenterX - poolHalfW,
          py,
          poolCenterX + poolHalfW * 1.4,
          py
        );
        const a = yFalloff * yFalloff * 0.42;
        pGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
        pGrad.addColorStop(0.55, `rgba(253, 224, 71, ${a.toFixed(3)})`);
        pGrad.addColorStop(0.85, `rgba(245, 158, 11, ${(a * 0.7).toFixed(3)})`);
        pGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = pGrad;
        ctx.fillRect(leftX, py, deckW, Math.max(1, plankH - 0.6));
      }
    }

    // Subtle wet rainwater sheen in center of boardwalk reflecting cool night sky
    const wetGrad = ctx.createLinearGradient(leftX, py, rightX, py);
    wetGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    wetGrad.addColorStop(0.45, `rgba(125, 211, 252, ${(0.04 + depth * 0.06).toFixed(3)})`);
    wetGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = wetGrad;
    ctx.fillRect(leftX, py, deckW, Math.max(1, plankH - 0.6));

    // Plank gap shadow line
    ctx.fillStyle = '#080b12';
    ctx.fillRect(leftX, py + plankH - 0.6, deckW, 0.6);

    py += plankH;
    plankIdx++;
  }

  // Heavy Timber Edge Beams & Bollard Posts + Braided Rope Railings
  ctx.strokeStyle = '#1e2536';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(pierTopLeft, horizonY);
  ctx.lineTo(pierBotLeft, h);
  ctx.moveTo(pierTopRight, horizonY);
  ctx.lineTo(pierBotRight, h);
  ctx.stroke();

  const postCount = 6;
  const leftPosts: { x: number; topY: number; baseY: number }[] = [];
  const rightPosts: { x: number; topY: number; baseY: number }[] = [];

  for (let p = 0; p < postCount; p++) {
    const t = (p + 0.45) / postCount;
    const easeT = Math.pow(t, 1.28);
    const by = horizonY + (h - horizonY) * easeT;
    const postH = 6 + easeT * 18;
    const postW = 1.6 + easeT * 3.4;

    const lx = pierTopLeft + (pierBotLeft - pierTopLeft) * easeT + postW * 0.6;
    const rx = pierTopRight + (pierBotRight - pierTopRight) * easeT - postW * 0.6;

    leftPosts.push({ x: lx, topY: by - postH, baseY: by });
    rightPosts.push({ x: rx, topY: by - postH, baseY: by });

    // Draw timber posts
    ctx.fillStyle = '#0c101a';
    ctx.fillRect(lx - postW * 0.5, by - postH, postW, postH);
    ctx.fillRect(rx - postW * 0.5, by - postH, postW, postH);

    // Moonlit rim on left edge of posts
    ctx.fillStyle = '#475569';
    ctx.fillRect(lx - postW * 0.5, by - postH, 1, postH);
    ctx.fillRect(rx - postW * 0.5, by - postH, 1, postH);
  }

  // Sagging Hemp Rope Railings Connecting Posts
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.1;
  for (let p = 0; p < postCount - 1; p++) {
    const l0 = leftPosts[p];
    const l1 = leftPosts[p + 1];
    ctx.beginPath();
    ctx.moveTo(l0.x, l0.topY + 2);
    ctx.quadraticCurveTo((l0.x + l1.x) * 0.5, (l0.topY + l1.topY) * 0.5 + 4 + p * 1.2, l1.x, l1.topY + 2);
    ctx.stroke();

    const r0 = rightPosts[p];
    const r1 = rightPosts[p + 1];
    ctx.beginPath();
    ctx.moveTo(r0.x, r0.topY + 2);
    ctx.quadraticCurveTo((r0.x + r1.x) * 0.5, (r0.topY + r1.topY) * 0.5 + 4 + p * 1.2, r1.x, r1.topY + 2);
    ctx.stroke();
  }

  // Ornate Victorian Harbor Streetlamp Posts (Halos Drawn Dynamically)
  for (const lc of lampCoords) {
    const pw = Math.max(1.2, 2.6 * lc.scale);
    ctx.fillStyle = '#070a12';
    ctx.fillRect(lc.x - pw * 1.5, lc.baseY - 4 * lc.scale, pw * 3, 4 * lc.scale);
    ctx.fillRect(lc.x - pw * 0.5, lc.topY + 2, pw, lc.baseY - lc.topY);
    ctx.fillRect(lc.x - 4 * lc.scale, lc.topY + 4 * lc.scale, 8 * lc.scale, 1.2);
    ctx.fillRect(lc.x - 4.5 * lc.scale, lc.topY - 4 * lc.scale, 9 * lc.scale, 2.2);
  }

  return canvas;
}

export function drawNightPierScene({
  ctx,
  w,
  h,
  timeSec,
  pointer,
}: SceneRenderContext): void {
  const key = `${w}x${h}`;
  if (!cachedBackdrop || cachedKey !== key) {
    cachedBackdrop = buildStaticPierBackdrop(w, h);
    cachedKey = key;
  }

  // 1. Blit Cached 4K Night Harbor & Wooden Boardwalk Pier
  ctx.drawImage(cachedBackdrop, 0, 0);

  const horizonY = Math.round(h * 0.46);
  const vanishX = Math.round(w * 0.53);
  const pierTopHalf = Math.max(8, Math.round(w * 0.016));
  const pierBotRight = Math.round(w * 0.92);
  const pierTopRight = vanishX + pierTopHalf;
  const cursorX = pointer.x * w;
  const cursorY = pointer.y * h;

  // 2. Twinkling Stars & Cross-Sparkle Gems
  const starCount = w < 480 ? 80 : 145;
  for (let i = 0; i < starCount; i++) {
    const sx = seededUnit(i * 3 + 101) * w;
    const sy = seededUnit(i * 3 + 102) * (horizonY * 0.88);
    const pulse = Math.sin(timeSec * (1.8 + (i % 4) * 0.4) + i * 1.6);
    if (pulse < -0.2) continue;

    ctx.fillStyle = pulse > 0.55 ? '#ffffff' : 'rgba(191, 219, 254, 0.72)';
    ctx.fillRect(sx, sy, 1, 1);

    if (i % 17 === 0 && pulse > 0.52) {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.fillRect(sx - 2, sy, 5, 1);
      ctx.fillRect(sx, sy - 2, 1, 5);
    }
  }

  // 3. Random 1–2 Shooting Stars
  const cycleLen = 5.8;
  const cycleIdx = Math.floor(timeSec / cycleLen);
  const cycleT = timeSec - cycleIdx * cycleLen;
  const burstCount = 1 + (Math.abs(Math.floor(Math.sin(cycleIdx * 73.1) * 100)) % 2);
  for (let s = 0; s < burstCount; s++) {
    const delay = 0.4 + s * 0.85 + seededUnit(cycleIdx * 11 + s) * 0.6;
    const dur = 0.76;
    const localT = cycleT - delay;
    if (localT < 0 || localT > dur) continue;

    const p = localT / dur;
    const ease = 1 - Math.pow(1 - p, 1.6);
    const fade = Math.sin(p * Math.PI);
    const startX = w * (0.22 + seededUnit(cycleIdx * 19 + s * 3) * 0.64);
    const startY = h * (0.04 + seededUnit(cycleIdx * 19 + s * 3 + 1) * 0.14);
    const dir = startX > w * 0.5 ? -1 : 1;
    const hx = startX + dir * w * 0.19 * ease;
    const hy = startY + h * 0.11 * ease;
    const tx = startX + dir * w * 0.19 * Math.max(0, ease - 0.26);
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

  // 4. Distant Illuminated Ferris Wheel on Left Peninsula
  const wheelX = Math.round(w * 0.24);
  const wheelY = Math.round(horizonY - h * 0.068);
  const wheelR = Math.max(12, Math.round(Math.min(w, h) * 0.046));

  ctx.strokeStyle = 'rgba(165, 180, 252, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(wheelX, wheelY, wheelR, 0, Math.PI * 2);
  ctx.stroke();

  // Delicate spokes
  for (let sp = 0; sp < 6; sp++) {
    const ang = timeSec * 0.32 + (sp * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(wheelX + Math.cos(ang) * wheelR, wheelY + Math.sin(ang) * wheelR);
    ctx.lineTo(wheelX - Math.cos(ang) * wheelR, wheelY - Math.sin(ang) * wheelR);
    ctx.stroke();
  }

  ctx.strokeStyle = '#071124';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(wheelX - wheelR * 0.5, horizonY - 4);
  ctx.lineTo(wheelX, wheelY);
  ctx.lineTo(wheelX + wheelR * 0.5, horizonY - 4);
  ctx.stroke();

  const cabinColors = ['#fb7185', '#fde047', '#38bdf8', '#4ade80'];
  for (let c = 0; c < 12; c++) {
    const ang = timeSec * 0.32 + (c * Math.PI * 2) / 12;
    const cx = wheelX + Math.cos(ang) * wheelR;
    const cy = wheelY + Math.sin(ang) * wheelR;
    ctx.fillStyle = cabinColors[c % cabinColors.length];
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
  }

  // 5. Shimmering Vertical Reflections on Calm Harbor Water
  const moonX = Math.round(w * 0.15);
  for (let wy = horizonY + 2; wy < h; wy += 2) {
    const depth = (wy - horizonY) / Math.max(1, h - horizonY);
    const wave = Math.sin(timeSec * 2.0 + wy * 0.22) * (3 + depth * 8);

    // Silver-blue moon reflection shimmer
    ctx.fillStyle = `rgba(224, 231, 255, ${(0.18 + (1 - depth) * 0.16).toFixed(3)})`;
    ctx.fillRect(moonX + wave - (3 + depth * 4), wy, 6 + depth * 8, 1);

    // Warm Ferris wheel & town reflections
    if (wy % 4 === 0 && depth < 0.72) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
      ctx.fillRect(wheelX - wave * 0.5, wy, 4, 1);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
      ctx.fillRect(w * 0.36 + wave * 0.4, wy, 3, 1);
    }
  }

  // 6. Gently Bobbing Wooden Rowboat with Hanging Bow Lantern & Water Ripples
  const boatX = w * 0.21 + Math.sin(timeSec * 0.6) * 8;
  const boatY = horizonY + (h - horizonY) * 0.38 + Math.sin(timeSec * 1.9) * 1.5;

  // Expanding concentric water ripples around boat hull
  const ripPhase = (timeSec * 0.55) % 1;
  ctx.strokeStyle = `rgba(147, 197, 253, ${((1 - ripPhase) * 0.28).toFixed(3)})`;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(boatX, boatY + 4, 14 + ripPhase * 22, 3 + ripPhase * 5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Curved wooden rowboat hull & thwarts
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(boatX - 16, boatY);
  ctx.quadraticCurveTo(boatX, boatY + 2, boatX + 16, boatY - 1);
  ctx.lineTo(boatX + 12, boatY + 5);
  ctx.quadraticCurveTo(boatX, boatY + 7, boatX - 11, boatY + 5);
  ctx.closePath();
  ctx.fill();

  // Warm gunwale trim
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(boatX - 16, boatY);
  ctx.quadraticCurveTo(boatX, boatY + 2, boatX + 16, boatY - 1);
  ctx.stroke();

  // Bow lantern & golden water reflection
  const lanternX = boatX + 14;
  const lanternY = boatY - 5 + Math.sin(timeSec * 2.5) * 0.6;
  const lGlow = ctx.createRadialGradient(lanternX, lanternY, 1, lanternX, lanternY, 14);
  lGlow.addColorStop(0, 'rgba(254, 249, 195, 0.96)');
  lGlow.addColorStop(0.4, 'rgba(253, 224, 71, 0.36)');
  lGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = lGlow;
  ctx.beginPath();
  ctx.arc(lanternX, lanternY, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(lanternX - 1, lanternY - 1, 2, 2);

  // Shimmering vertical lantern reflection under boat
  for (let ry = 0; ry < 18; ry += 2) {
    const rw = 8 - ry * 0.3;
    const rx = lanternX + Math.sin(timeSec * 3.2 + ry * 0.6) * 2.2 - rw * 0.5;
    ctx.fillStyle = `rgba(253, 224, 71, ${(0.34 * (1 - ry / 18)).toFixed(3)})`;
    ctx.fillRect(rx, boatY + 7 + ry, Math.max(1, rw), 1);
  }

  // 7. Three Warm Breathing Victorian Streetlamp Halos Along the Boardwalk
  const lampSpecs = [
    { t: 0.24, scale: 0.45 },
    { t: 0.5, scale: 0.72 },
    { t: 0.82, scale: 1.0 },
  ];

  for (let i = 0; i < lampSpecs.length; i++) {
    const ls = lampSpecs[i];
    const easeT = Math.pow(ls.t, 1.25);
    const lx = pierTopRight + (pierBotRight - pierTopRight) * easeT - (3 + easeT * 8);
    const by = horizonY + (h - horizonY) * easeT;
    const topY = by - (h * 0.08 + easeT * h * 0.22);
    const pulse = 0.95 + 0.05 * Math.sin(timeSec * 2.2 + i * 1.7);
    const haloR = Math.min(w, h) * 0.16 * ls.scale * pulse;

    const halo = ctx.createRadialGradient(lx, topY, 1.5, lx, topY, haloR);
    halo.addColorStop(0, 'rgba(254, 249, 195, 0.96)');
    halo.addColorStop(0.26, 'rgba(253, 224, 71, 0.46)');
    halo.addColorStop(0.62, 'rgba(245, 158, 11, 0.14)');
    halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, topY, haloR, 0, Math.PI * 2);
    ctx.fill();

    const cw = Math.max(2, 5.5 * ls.scale);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(lx - cw * 0.5, topY - cw * 0.5, cw, cw);
  }

  // 8. Interactive Golden-Mint Fireflies Drifting Over the Pier & Harbor
  const fireflyCount = w < 480 ? 20 : 34;
  for (let f = 0; f < fireflyCount; f++) {
    const isCurious = f < 4 && pointer.y > 0.38;
    const baseFx = seededUnit(f * 5 + 201) * w;
    const baseFy = horizonY + seededUnit(f * 5 + 202) * (h - horizonY - 8);

    let fx: number;
    let fy: number;
    if (isCurious) {
      const ang = timeSec * (1.2 + f * 0.25) + f * 1.6;
      const orbitR = 14 + f * 8;
      fx = cursorX + Math.cos(ang) * orbitR;
      fy = cursorY + Math.sin(ang * 1.2) * (orbitR * 0.65);
    } else {
      fx =
        (((baseFx + Math.sin(timeSec * 0.8 + f * 1.9) * 18 + (pointer.x - 0.5) * 14) % w) + w) % w;
      fy = baseFy + Math.cos(timeSec * 1.0 + f * 1.4) * 7;
    }

    const pulse = isCurious
      ? 0.65 + 0.35 * Math.sin(timeSec * 3.2 + f)
      : 0.3 + 0.7 * Math.max(0, Math.sin(timeSec * 2.6 + f * 2.1));

    if (pulse > 0.2) {
      const glowR = 3.5 + pulse * 4.5;
      const glow = ctx.createRadialGradient(fx, fy, 0.3, fx, fy, glowR);
      glow.addColorStop(0, `rgba(254, 249, 195, ${(pulse * 0.95).toFixed(3)})`);
      glow.addColorStop(0.4, `rgba(110, 231, 183, ${(pulse * 0.45).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy, glowR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}