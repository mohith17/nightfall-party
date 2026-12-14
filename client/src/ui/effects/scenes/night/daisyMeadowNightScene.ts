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

function getValleyHorizonY(nx: number, h: number): number {
  const dip = Math.sin(nx * Math.PI) * 0.052;
  const undulation = Math.sin(nx * 8.5 + 0.6) * 0.011 + Math.cos(nx * 16.0) * 0.005;
  return h * (0.43 + dip + undulation);
}

interface DaisyPlant {
  nx: number;
  depth: number;
  petals: number;
  phase: number;
  variant: 'daisy' | 'spike';
}

const FLORA_FIELD: DaisyPlant[] = Array.from({ length: 240 }, (_, i): DaisyPlant => {
  const depth = Math.pow(seededUnit(i * 11 + 2), 0.88);
  return {
    nx: 0.01 + seededUnit(i * 11 + 1) * 0.98,
    depth,
    petals: 9 + (i % 4),
    phase: seededUnit(i * 11 + 3) * Math.PI * 2,
    variant: i % 6 === 0 && depth > 0.24 ? 'spike' : 'daisy',
  };
}).sort((a, b) => a.depth - b.depth);

let cachedBackdrop: HTMLCanvasElement | null = null;
let cachedKey = '';

function paintOrganicCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  moonX: number,
  moonY: number,
  seed: number
): void {
  const x0 = Math.max(0, Math.floor(cx - rx * 1.45));
  const x1 = Math.min(ctx.canvas.width, Math.ceil(cx + rx * 1.45));
  const y0 = Math.max(0, Math.floor(cy - ry * 1.55));
  const y1 = Math.min(ctx.canvas.height, Math.ceil(cy + ry * 1.35));

  for (let py = y0; py < y1; py++) {
    const ny = (py - cy) / Math.max(1, ry);
    for (let px = x0; px < x1; px++) {
      const nx = (px - cx) / Math.max(1, rx);
      // Flat wispy base + billowy top arch
      const yWeight = ny > 0 ? ny * 1.45 : ny * 0.95;
      const radial = Math.hypot(nx * 0.92, yWeight);
      if (radial > 1.32) continue;

      const warpX = fbm2D(px * 0.045, py * 0.06, seed) - 0.5;
      const warpY = fbm2D(px * 0.05, py * 0.065, seed + 41) - 0.5;
      const detail = fbm2D(px * 0.085 + warpX * 1.8, py * 0.11 + warpY * 1.8, seed + 83);
      const density = 1.04 - radial + (detail - 0.46) * 0.92;

      if (density <= 0.04) continue;

      // Directional moonlight factor toward (moonX, moonY)
      const toMoonX = (moonX - px) / Math.max(1, rx * 2.5);
      const toMoonY = (moonY - py) / Math.max(1, ry * 2.5);
      const rimBias = THREE_CLAMP(-ny * 0.45 + (toMoonX * 0.25 + toMoonY * 0.25), -0.4, 0.55);
      const shade = density + rimBias;
      const alpha = Math.min(0.94, density * 1.85);

      if (shade > 0.66) {
        ctx.fillStyle = `rgba(166, 198, 238, ${alpha.toFixed(2)})`;
      } else if (shade > 0.48) {
        ctx.fillStyle = `rgba(104, 138, 189, ${alpha.toFixed(2)})`;
      } else if (shade > 0.3) {
        ctx.fillStyle = `rgba(54, 81, 132, ${alpha.toFixed(2)})`;
      } else {
        ctx.fillStyle = `rgba(24, 41, 78, ${(alpha * 0.9).toFixed(2)})`;
      }
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

function THREE_CLAMP(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function paintOrganicPineTree(
  ctx: CanvasRenderingContext2D,
  tx: number,
  baseY: number,
  treeH: number,
  moonX: number,
  seed: number
): void {
  const litOnRight = moonX > tx;
  const trunkW = Math.max(1, Math.round(treeH * 0.045));

  // Tapered dark trunk
  ctx.fillStyle = '#060e18';
  ctx.fillRect(Math.round(tx - trunkW * 0.5), Math.round(baseY - treeH * 0.85), trunkW, Math.round(treeH * 0.87));

  // Crown spire tip
  ctx.fillStyle = '#091926';
  ctx.beginPath();
  ctx.moveTo(tx, baseY - treeH);
  ctx.lineTo(tx - treeH * 0.06, baseY - treeH * 0.88);
  ctx.lineTo(tx + treeH * 0.06, baseY - treeH * 0.88);
  ctx.closePath();
  ctx.fill();

  // Organic drooping, irregular conifer boughs from top to base
  const branchRows = Math.max(7, Math.round(treeH / 3.4));
  for (let b = 0; b < branchRows; b++) {
    const u = b / branchRows; // 0 = near crown, 1 = near base
    const by = baseY - treeH * (0.12 + (1 - u) * 0.78);
    const jitterW = 0.78 + seededUnit(seed + b * 7) * 0.44;
    const span = (0.08 + Math.pow(u, 0.86) * 0.27) * treeH * jitterW;
    const droop = (1.2 + u * 3.8) * (0.8 + seededUnit(seed + b * 13) * 0.5);

    // Left bough cluster
    const leftSpan = span * (0.85 + seededUnit(seed + b * 3 + 1) * 0.3);
    ctx.strokeStyle = !litOnRight && u < 0.75 ? '#1b3b4e' : '#091826';
    ctx.lineWidth = Math.max(1.1, (1.2 + u * 1.6));
    ctx.beginPath();
    ctx.moveTo(tx, by - droop * 0.35);
    ctx.quadraticCurveTo(tx - leftSpan * 0.52, by - droop * 0.1, tx - leftSpan, by + droop);
    ctx.stroke();

    // Sub-needles hanging from left bough
    const subCount = Math.max(2, Math.round(leftSpan / 3.5));
    for (let s = 1; s <= subCount; s++) {
      const su = s / (subCount + 1);
      const sx = tx - leftSpan * su;
      const sy = by + droop * su * su;
      const needleLen = (1.5 + u * 2.8) * (0.7 + seededUnit(seed + b * 19 + s) * 0.6);
      ctx.fillStyle = !litOnRight && su > 0.55 ? '#234a5e' : '#081522';
      ctx.fillRect(Math.round(sx), Math.round(sy), 1, Math.round(needleLen));
    }

    // Right bough cluster
    const rightSpan = span * (0.85 + seededUnit(seed + b * 3 + 2) * 0.3);
    ctx.strokeStyle = litOnRight && u < 0.75 ? '#1b3b4e' : '#091826';
    ctx.beginPath();
    ctx.moveTo(tx, by - droop * 0.35);
    ctx.quadraticCurveTo(tx + rightSpan * 0.52, by - droop * 0.1, tx + rightSpan, by + droop);
    ctx.stroke();

    for (let s = 1; s <= subCount; s++) {
      const su = s / (subCount + 1);
      const sx = tx + rightSpan * su;
      const sy = by + droop * su * su;
      const needleLen = (1.5 + u * 2.8) * (0.7 + seededUnit(seed + b * 23 + s) * 0.6);
      ctx.fillStyle = litOnRight && su > 0.55 ? '#234a5e' : '#081522';
      ctx.fillRect(Math.round(sx), Math.round(sy), 1, Math.round(needleLen));
    }
  }
}

function paintOrganicBush(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  rx: number,
  ry: number,
  seed: number
): void {
  // Soft grass shadow nestled into slope (no hard black ellipse)
  const shadowGrad = ctx.createRadialGradient(bx, by + ry * 0.25, rx * 0.1, bx, by + ry * 0.25, rx * 1.25);
  shadowGrad.addColorStop(0, 'rgba(7, 22, 20, 0.75)');
  shadowGrad.addColorStop(1, 'rgba(7, 22, 20, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(bx, by + ry * 0.25, rx * 1.25, ry * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Organic jagged foliage leaf clusters
  const x0 = Math.max(0, Math.floor(bx - rx * 1.25));
  const x1 = Math.min(ctx.canvas.width, Math.ceil(bx + rx * 1.25));
  const y0 = Math.max(0, Math.floor(by - ry * 1.25));
  const y1 = Math.min(ctx.canvas.height, Math.ceil(by + ry * 0.5));

  for (let py = y0; py < y1; py++) {
    const ny = (py - (by - ry * 0.25)) / Math.max(1, ry);
    for (let px = x0; px < x1; px++) {
      const nx = (px - bx) / Math.max(1, rx);
      const radial = Math.hypot(nx, ny > 0 ? ny * 1.5 : ny);
      if (radial > 1.15) continue;

      const leafNoise = fbm2D(px * 0.26, py * 0.28, seed);
      const edge = 0.92 - radial + (leafNoise - 0.48) * 0.78;
      if (edge <= 0) continue;

      const light = -ny * 0.45 + (leafNoise - 0.45) * 0.75;
      if (light > 0.34) {
        ctx.fillStyle = '#4a7c6b';
      } else if (light > 0.12) {
        ctx.fillStyle = '#275248';
      } else if (light > -0.1) {
        ctx.fillStyle = '#163631';
      } else {
        ctx.fillStyle = '#0c211f';
      }
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

function buildStaticMeadowBackdrop(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  const moonX = w * 0.56;
  const moonY = h * 0.22;

  // 1. Deep Nocturnal Indigo-Blue Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.52);
  skyGrad.addColorStop(0, '#070f24');
  skyGrad.addColorStop(0.52, '#11244d');
  skyGrad.addColorStop(1, '#203f78');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.55);

  // Diagonal Milky Way Stardust Stream (Top-Center to Right Horizon)
  ctx.save();
  ctx.translate(w * 0.78, h * 0.14);
  ctx.rotate(0.5);
  const mwGrad = ctx.createLinearGradient(0, -h * 0.15, 0, h * 0.15);
  mwGrad.addColorStop(0, 'rgba(147, 197, 253, 0)');
  mwGrad.addColorStop(0.5, 'rgba(186, 214, 255, 0.18)');
  mwGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
  ctx.fillStyle = mwGrad;
  ctx.fillRect(-w * 0.55, -h * 0.15, w * 1.1, h * 0.3);

  for (let s = 0; s < 340; s++) {
    const mx = (seededUnit(s * 5 + 1) - 0.5) * w * 0.9;
    const my = (seededUnit(s * 5 + 2) - 0.5) * h * 0.24;
    ctx.fillStyle = s % 5 === 0 ? 'rgba(254, 249, 195, 0.6)' : 'rgba(219, 234, 254, 0.48)';
    ctx.fillRect(Math.round(mx), Math.round(my), 1, 1);
  }
  ctx.restore();

  // 2. Organic Painted Cumulus Clouds Framing the Sky
  paintOrganicCloud(ctx, w * 0.1, h * 0.13, w * 0.12, h * 0.055, moonX, moonY, 11);
  paintOrganicCloud(ctx, w * 0.17, h * 0.27, w * 0.15, h * 0.068, moonX, moonY, 23);
  paintOrganicCloud(ctx, w * 0.45, h * 0.22, w * 0.1, h * 0.048, moonX, moonY, 37);
  paintOrganicCloud(ctx, w * 0.66, h * 0.21, w * 0.11, h * 0.052, moonX, moonY, 51);
  paintOrganicCloud(ctx, w * 0.84, h * 0.28, w * 0.11, h * 0.042, moonX, moonY, 67);

  // 3. Full Moon & Atmospheric Scattering Halo
  const moonR = Math.max(14, Math.round(Math.min(w, h) * 0.066));
  const outerHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 4.6);
  outerHalo.addColorStop(0, 'rgba(235, 245, 255, 0.65)');
  outerHalo.addColorStop(0.35, 'rgba(165, 205, 255, 0.25)');
  outerHalo.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = outerHalo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 4.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  // Soft wispy cloud veil crossing in front of the lower moon
  paintOrganicCloud(ctx, moonX - moonR * 0.55, moonY + moonR * 0.42, moonR * 1.45, moonR * 0.55, moonX, moonY, 89);

  // 4. Distant Layered Blue Mountain Ridges
  ctx.fillStyle = '#162c52';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.52);
  for (let x = 0; x <= w; x += 3) {
    const nx = x / w;
    const my = h * (0.4 + Math.sin(nx * 4.2 + 0.4) * 0.032 + Math.cos(nx * 11.5) * 0.01);
    ctx.lineTo(x, my);
  }
  ctx.lineTo(w, h * 0.52);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f213d';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.54);
  for (let x = 0; x <= w; x += 3) {
    const nx = x / w;
    const my = h * (0.425 + Math.sin(nx * 3.4 + 1.8) * 0.035 + Math.sin(nx * 15.0) * 0.008);
    ctx.lineTo(x, my);
  }
  ctx.lineTo(w, h * 0.54);
  ctx.closePath();
  ctx.fill();

  // 5. Organic Conifer Forest Framing Left & Right Ridges + Distant Valley Treeline
  const treeCount = Math.max(58, Math.round(w / 9));
  const treeSpecs: { x: number; baseY: number; treeH: number; seed: number }[] = [];
  for (let i = 0; i < treeCount; i++) {
    const nx = (i + seededUnit(i * 3 + 7) * 0.85) / treeCount;
    const edgeFactor = Math.pow(Math.abs(nx - 0.5) * 2, 1.55);
    const baseY = getValleyHorizonY(nx, h) + 3 + (seededUnit(i * 3 + 9) - 0.5) * 4;
    const treeH = h * (0.038 + edgeFactor * 0.185 + seededUnit(i * 3 + 8) * 0.055);
    treeSpecs.push({ x: nx * w, baseY, treeH, seed: i * 31 + 5 });
  }
  treeSpecs.sort((a, b) => a.baseY - b.baseY);
  for (const t of treeSpecs) {
    paintOrganicPineTree(ctx, t.x, t.baseY, t.treeH, moonX, t.seed);
  }

  // Soft Silver-Blue Horizon Valley Mist Blending Tree Bases
  const mistGrad = ctx.createLinearGradient(0, h * 0.4, 0, h * 0.53);
  mistGrad.addColorStop(0, 'rgba(186, 230, 253, 0)');
  mistGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.28)');
  mistGrad.addColorStop(1, 'rgba(20, 48, 46, 0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, h * 0.4, w, h * 0.13);

  // 6. Undulating Rolling Meadow Hills & Moonlit Swales
  const meadowBase = ctx.createLinearGradient(0, h * 0.44, 0, h);
  meadowBase.addColorStop(0, '#132e30');
  meadowBase.addColorStop(0.35, '#1a423b');
  meadowBase.addColorStop(0.75, '#13322c');
  meadowBase.addColorStop(1, '#0c201d');
  ctx.fillStyle = meadowBase;
  ctx.fillRect(0, h * 0.44, w, h * 0.56);

  // Moonlit Rolling Meadow Swale 1
  ctx.fillStyle = '#2d594c';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.54);
  for (let x = 0; x <= w; x += 3) {
    const nx = x / w;
    const sy = h * (0.505 + Math.sin(nx * 5.2 - 0.5) * 0.032 + Math.cos(nx * 12) * 0.008);
    ctx.lineTo(x, sy);
  }
  ctx.lineTo(w, h * 0.72);
  ctx.lineTo(0, h * 0.72);
  ctx.closePath();
  ctx.fill();

  // Moonlit Rolling Meadow Swale 2 (Diagonal Sunlit Swale)
  ctx.fillStyle = '#3d705e';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.68);
  for (let x = 0; x <= w; x += 3) {
    const nx = x / w;
    const sy = h * (0.635 - nx * 0.09 + Math.sin(nx * 6.5 + 1.1) * 0.025);
    ctx.lineTo(x, sy);
  }
  ctx.lineTo(w, h * 0.74);
  ctx.lineTo(0, h * 0.84);
  ctx.closePath();
  ctx.fill();

  // Foreground Rich Emerald-Teal Slope
  const fgGrad = ctx.createLinearGradient(0, h * 0.66, 0, h);
  fgGrad.addColorStop(0, '#1b4238');
  fgGrad.addColorStop(0.55, '#13322a');
  fgGrad.addColorStop(1, '#0b1f1a');
  ctx.fillStyle = fgGrad;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.73);
  for (let x = 0; x <= w; x += 3) {
    const nx = x / w;
    const sy = h * (0.71 + Math.sin(nx * 4.4 + 2.2) * 0.03);
    ctx.lineTo(x, sy);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Organic Leafy Hill Shrubs (No Dark Oval Blobs)
  paintOrganicBush(ctx, w * 0.09, h * 0.58, w * 0.034, h * 0.032, 101);
  paintOrganicBush(ctx, w * 0.29, h * 0.54, w * 0.024, h * 0.024, 202);
  paintOrganicBush(ctx, w * 0.73, h * 0.51, w * 0.032, h * 0.03, 303);
  paintOrganicBush(ctx, w * 0.86, h * 0.54, w * 0.024, h * 0.022, 404);

  // Soft Ground Mist Pocket in Mid-Left Valley
  const valleyMist = ctx.createRadialGradient(w * 0.36, h * 0.55, 4, w * 0.36, h * 0.55, w * 0.25);
  valleyMist.addColorStop(0, 'rgba(186, 230, 253, 0.24)');
  valleyMist.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = valleyMist;
  ctx.fillRect(0, h * 0.46, w * 0.72, h * 0.18);

  // 7. Dense Textured Base Grass Tufts Across Entire Meadow
  const tuftColors = ['#0a1d1a', '#13322b', '#1e4a3f', '#2f6b57', '#4b8c71'];
  const tuftCount = Math.round(w * 6.0);
  for (let i = 0; i < tuftCount; i++) {
    const tx = seededUnit(i * 7 + 31) * w;
    const depth = Math.pow(seededUnit(i * 7 + 32), 0.85);
    const topY = getValleyHorizonY(tx / w, h) + 2;
    const ty = topY + depth * (h - topY);
    const bladeH = 2 + depth * (h * 0.044);
    const lean = (seededUnit(i * 7 + 33) - 0.5) * (2 + depth * 5);

    ctx.strokeStyle = tuftColors[i % tuftColors.length];
    ctx.lineWidth = depth > 0.65 ? 1.2 : 0.85;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + lean, ty - bladeH);
    ctx.stroke();
  }

  return canvas;
}

export function drawDaisyMeadowNightScene({
  ctx,
  w,
  h,
  timeSec,
  pointer,
}: SceneRenderContext): void {
  const key = `${w}x${h}`;
  if (!cachedBackdrop || cachedKey !== key) {
    cachedBackdrop = buildStaticMeadowBackdrop(w, h);
    cachedKey = key;
  }

  // 1. Blit Cached Rich Painterly-Pixel Landscape
  ctx.drawImage(cachedBackdrop, 0, 0);

  const cursorX = pointer.x * w;
  const cursorY = pointer.y * h;
  const gust = Math.sin(timeSec * 1.4) * 0.85 + (pointer.x - 0.5) * 2.6;

  // 2. Interactive Volumetric Moonbeams (Shifting Gently with Cursor & Breeze)
  const moonX = w * 0.56 + (pointer.x - 0.5) * 8;
  const moonY = h * 0.22 + (pointer.y - 0.5) * 4;
  const moonR = Math.max(14, Math.round(Math.min(w, h) * 0.066));
  const beamSpecs = [
    { offX: -moonR * 0.45, spreadTop: moonR * 0.7, spreadBot: w * 0.11, alpha: 0.11 },
    { offX: moonR * 0.35, spreadTop: moonR * 0.9, spreadBot: w * 0.16, alpha: 0.09 },
    { offX: moonR * 1.15, spreadTop: moonR * 0.5, spreadBot: w * 0.08, alpha: 0.07 },
  ];
  for (let b = 0; b < beamSpecs.length; b++) {
    const spec = beamSpecs[b];
    const shimmer = 0.85 + 0.15 * Math.sin(timeSec * 1.1 + b * 1.7);
    const x0 = moonX + spec.offX;
    const y0 = moonY + moonR * 0.3;
    const x1 = x0 + w * 0.22 + (pointer.x - 0.5) * 24;
    const y1 = h * 0.68;
    const rayGrad = ctx.createLinearGradient(x0, y0, x1, y1);
    rayGrad.addColorStop(0, `rgba(224, 242, 254, ${(spec.alpha * shimmer).toFixed(3)})`);
    rayGrad.addColorStop(0.6, `rgba(186, 230, 253, ${(spec.alpha * 0.45 * shimmer).toFixed(3)})`);
    rayGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(x0 - spec.spreadTop, y0);
    ctx.lineTo(x0 + spec.spreadTop, y0);
    ctx.lineTo(x1 + spec.spreadBot, y1);
    ctx.lineTo(x1 - spec.spreadBot, y1);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Twinkling Stars & 4-Point Cross-Sparkle Gems
  const starCount = w < 420 ? 65 : 115;
  for (let i = 0; i < starCount; i++) {
    const sx = Math.round(seededUnit(i * 3 + 101) * w);
    const sy = Math.round(seededUnit(i * 3 + 102) * (h * 0.38));
    const pulse = Math.sin(timeSec * (1.8 + (i % 4) * 0.45) + i * 1.7);
    if (pulse < -0.2) continue;

    ctx.fillStyle = pulse > 0.55 ? '#ffffff' : 'rgba(191, 219, 254, 0.72)';
    ctx.fillRect(sx, sy, 1, 1);

    if (i % 15 === 0 && pulse > 0.48) {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.fillRect(sx - 2, sy, 5, 1);
      ctx.fillRect(sx, sy - 2, 1, 5);
    }
  }

  // 4. Random 1–3 Shooting Stars Streaking Across the Night Sky
  const cycleLen = 5.4;
  const cycleIdx = Math.floor(timeSec / cycleLen);
  const cycleT = timeSec - cycleIdx * cycleLen;
  const burstCount = 1 + (Math.abs(Math.floor(Math.sin(cycleIdx * 91.3) * 100)) % 3); // 1, 2, or 3 stars

  for (let s = 0; s < burstCount; s++) {
    const starDelay = 0.35 + s * 0.75 + seededUnit(cycleIdx * 17 + s) * 0.6;
    const starDur = 0.78;
    const localT = cycleT - starDelay;
    if (localT < 0 || localT > starDur) continue;

    const p = localT / starDur;
    const ease = 1 - Math.pow(1 - p, 1.6);
    const fade = Math.sin(p * Math.PI);

    const startX = w * (0.14 + seededUnit(cycleIdx * 23 + s * 3) * 0.72);
    const startY = h * (0.04 + seededUnit(cycleIdx * 23 + s * 3 + 1) * 0.18);
    const dirSign = startX > w * 0.5 ? -1 : 1;
    const dx = dirSign * w * (0.16 + seededUnit(cycleIdx * 23 + s * 3 + 2) * 0.14);
    const dy = h * (0.12 + seededUnit(cycleIdx * 29 + s) * 0.08);

    const headX = startX + dx * ease;
    const headY = startY + dy * ease;
    const tailLen = 0.28 * Math.min(1, p * 3);
    const tailX = startX + dx * Math.max(0, ease - tailLen);
    const tailY = startY + dy * Math.max(0, ease - tailLen);

    const trailGrad = ctx.createLinearGradient(tailX, tailY, headX, headY);
    trailGrad.addColorStop(0, 'rgba(186, 230, 253, 0)');
    trailGrad.addColorStop(0.65, `rgba(199, 210, 254, ${(fade * 0.55).toFixed(3)})`);
    trailGrad.addColorStop(1, `rgba(255, 255, 255, ${(fade * 0.95).toFixed(3)})`);

    ctx.strokeStyle = trailGrad;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(headX, headY);
    ctx.stroke();

    // Glowing star head
    ctx.fillStyle = `rgba(255, 255, 255, ${fade.toFixed(3)})`;
    ctx.fillRect(Math.round(headX - 1), Math.round(headY - 1), 2, 2);
  }

  // 5. Drifting Valley Mist Ribbon
  const mistDrift = Math.sin(timeSec * 0.35) * 14 + (pointer.x - 0.5) * 18;
  const driftMist = ctx.createRadialGradient(
    w * 0.44 + mistDrift,
    h * 0.53,
    4,
    w * 0.44 + mistDrift,
    h * 0.53,
    w * 0.28
  );
  driftMist.addColorStop(0, 'rgba(219, 234, 254, 0.16)');
  driftMist.addColorStop(1, 'rgba(219, 234, 254, 0)');
  ctx.fillStyle = driftMist;
  ctx.fillRect(0, h * 0.44, w, h * 0.18);

  // 6. Interactive Swaying Foreground Grass Blades (Responds to Wind & Cursor Touch)
  const fgGrassCols = ['#122e28', '#1d473c', '#2e6956', '#4b8c70', '#68ab8c'];
  const animBladeCount = w < 420 ? 180 : 340;
  const cursorRadius = w * 0.09;

  for (let i = 0; i < animBladeCount; i++) {
    const gx = seededUnit(i * 9 + 51) * w;
    const depth = 0.24 + Math.pow(seededUnit(i * 9 + 52), 0.8) * 0.76;
    const topY = getValleyHorizonY(gx / w, h) + 4;
    const gy = topY + depth * (h - topY);
    const bladeH = (3 + depth * 15) * (h / 340);

    // Gentle parting push when cursor sweeps over grass
    const distToCursor = Math.hypot(gx - cursorX, gy - cursorY);
    const cursorPush =
      distToCursor < cursorRadius
        ? Math.sign(gx - cursorX || 1) * (1 - distToCursor / cursorRadius) * (7 + depth * 8)
        : 0;

    const sway =
      Math.sin(timeSec * 2.1 + gx * 0.04 + gy * 0.03) * (1.2 + depth * 3.8) +
      gust * depth * 2.6 +
      cursorPush;

    ctx.strokeStyle = fgGrassCols[i % fgGrassCols.length];
    ctx.lineWidth = depth > 0.7 ? 1.2 : 0.9;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + sway * 0.4, gy - bladeH * 0.55, gx + sway, gy - bladeH);
    ctx.stroke();
  }

  // 7. Interactive Perspective-Scaled Daisies & White Wildflower Spikes
  const plants = w < 420 ? FLORA_FIELD.filter((_, idx) => idx % 2 === 0) : FLORA_FIELD;
  for (const plant of plants) {
    const px = plant.nx * w;
    const topY = getValleyHorizonY(plant.nx, h) + 3;
    const py = topY + plant.depth * (h - topY - 2);
    const stemH = (2.5 + plant.depth * 14) * (h / 340);

    const distToCursor = Math.hypot(px - cursorX, py - cursorY);
    const cursorPush =
      distToCursor < cursorRadius * 1.15
        ? Math.sign(px - cursorX || 1) *
          (1 - distToCursor / (cursorRadius * 1.15)) *
          (6 + plant.depth * 10)
        : 0;

    const sway =
      Math.sin(timeSec * 1.85 + plant.phase + px * 0.025) * (0.8 + plant.depth * 3.4) +
      gust * plant.depth * 2.4 +
      cursorPush;
    const hx = px + sway;
    const hy = py - stemH;

    // Slender Green Stem
    ctx.strokeStyle = plant.depth > 0.5 ? '#266950' : '#184738';
    ctx.lineWidth = plant.depth > 0.68 ? 1.1 : 0.8;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + sway * 0.35, py - stemH * 0.5, hx, hy);
    ctx.stroke();

    if (plant.variant === 'spike') {
      const spikeH = (4 + plant.depth * 8) * (h / 340);
      for (let b = 0; b < 5; b++) {
        const u = b / 4;
        const bx = hx + (b % 2 === 0 ? -1.1 : 1.1) * (1 - u * 0.5);
        const by = hy - u * spikeH;
        ctx.fillStyle = b % 2 === 0 ? '#f1f5f9' : '#cbd5e1';
        ctx.beginPath();
        ctx.arc(bx, by, (1.1 - u * 0.45) * (0.6 + plant.depth), 0, Math.PI * 2);
        ctx.fill();
      }
      continue;
    }

    if (plant.depth < 0.26) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(Math.round(hx - 1), Math.round(hy), 3, 1);
      ctx.fillRect(Math.round(hx), Math.round(hy - 1), 1, 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(hx), Math.round(hy), 1, 1);
    } else if (plant.depth < 0.6) {
      const r = (1.6 + plant.depth * 2.2) * (h / 340);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 0.4, r * 1.15, r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      for (let p = 0; p < 8; p++) {
        const ang = (p / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(
          hx + Math.cos(ang) * r * 0.68,
          hy + Math.sin(ang) * r * 0.45,
          r * 0.55,
          r * 0.25,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(hx, hy, Math.max(0.8, r * 0.36), 0, Math.PI * 2);
      ctx.fill();
    } else {
      const r = (2.8 + plant.depth * 3.4) * (h / 340);

      ctx.fillStyle = '#0f2b24';
      ctx.beginPath();
      ctx.ellipse(px, py, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let p = 0; p < plant.petals; p++) {
        const ang = (p / plant.petals) * Math.PI * 2 + 0.15;
        const ox = Math.cos(ang) * r * 0.72;
        const oy = Math.sin(ang) * r * 0.46;

        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.ellipse(hx + ox, hy + oy + 0.45, r * 0.58, r * 0.24, ang, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(hx + ox, hy + oy, r * 0.55, r * 0.22, ang, 0, Math.PI * 2);
        ctx.fill();
      }

      const cr = Math.max(1.2, r * 0.36);
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(hx, hy + 0.3, cr, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(hx - cr * 0.15, hy - cr * 0.15, cr * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 8. Interactive Golden-Lime Fireflies (A Few Curious Ones Orbit Near Cursor)
  const fireflyCount = w < 420 ? 20 : 34;
  for (let f = 0; f < fireflyCount; f++) {
    const isCurious = f < 4 && pointer.y > 0.36;
    const baseFx = seededUnit(f * 5 + 201) * w;
    const baseFy = h * 0.44 + seededUnit(f * 5 + 202) * (h * 0.52);

    let fx: number;
    let fy: number;
    if (isCurious) {
      const orbitAng = timeSec * (1.2 + f * 0.25) + f * 1.6;
      const orbitR = 14 + f * 8;
      fx = cursorX + Math.cos(orbitAng) * orbitR;
      fy = cursorY + Math.sin(orbitAng * 1.2) * (orbitR * 0.65);
    } else {
      fx =
        (((baseFx + Math.sin(timeSec * 0.75 + f * 1.9) * 18 + (pointer.x - 0.5) * 14) % w) + w) % w;
      fy = baseFy + Math.cos(timeSec * 0.95 + f * 1.4) * 7;
    }

    const pulse = isCurious
      ? 0.65 + 0.35 * Math.sin(timeSec * 3.2 + f)
      : 0.3 + 0.7 * Math.max(0, Math.sin(timeSec * 2.5 + f * 2.1));

    if (pulse > 0.2) {
      const haloR = 3.5 + pulse * 4.5;
      const glow = ctx.createRadialGradient(fx, fy, 0.3, fx, fy, haloR);
      glow.addColorStop(0, `rgba(254, 249, 195, ${(pulse * 0.95).toFixed(3)})`);
      glow.addColorStop(0.4, `rgba(190, 242, 100, ${(pulse * 0.45).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(163, 230, 53, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy, haloR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}