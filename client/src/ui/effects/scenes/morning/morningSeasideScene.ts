import { SceneRenderContext } from '../sceneTypes';

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

interface BirdSpec {
  baseX: number;
  baseY: number;
  speed: number;
  scale: number;
  phase: number;
}

const SEAGULLS: BirdSpec[] = [
  { baseX: 0.24, baseY: 0.21, speed: 0.015, scale: 0.9, phase: 0.0 },
  { baseX: 0.42, baseY: 0.18, speed: 0.012, scale: 0.72, phase: 1.6 },
  { baseX: 0.61, baseY: 0.24, speed: 0.018, scale: 0.65, phase: 3.1 },
  { baseX: 0.74, baseY: 0.19, speed: 0.011, scale: 0.8, phase: 4.5 },
];

// Coupled spring physics for sheer linen balcony curtains
let leftCurtainSway = 0;
let leftCurtainVel = 0;
let rightCurtainSway = 0;
let rightCurtainVel = 0;
let prevPointer = { x: 0.5, y: 0.5 };
let lastSimTime = 0;

function updateCurtainPhysics(timeSec: number, pointer: { x: number; y: number }): void {
  const dt = Math.min(0.05, Math.max(0.001, timeSec - lastSimTime));
  lastSimTime = timeSec;

  const vx = (pointer.x - prevPointer.x) / dt;
  prevPointer = { x: pointer.x, y: pointer.y };

  const seaBreeze = Math.sin(timeSec * 1.2) * 0.022 + Math.cos(timeSec * 0.65) * 0.011;
  let leftImpulse = seaBreeze;
  let rightImpulse = seaBreeze * 0.92;

  if (pointer.x < 0.42 && pointer.y > 0.1 && pointer.y < 0.72) {
    const prox = Math.max(0, 1 - Math.abs(pointer.x - 0.28) / 0.16);
    leftImpulse += vx * 0.16 * prox;
  }
  if (pointer.x > 0.58 && pointer.x < 0.9 && pointer.y > 0.1 && pointer.y < 0.72) {
    const prox = Math.max(0, 1 - Math.abs(pointer.x - 0.72) / 0.16);
    rightImpulse += vx * 0.16 * prox;
  }

  leftCurtainVel += (-11.5 * leftCurtainSway + leftImpulse * 28.0) * dt;
  leftCurtainVel *= Math.exp(-3.8 * dt);
  leftCurtainSway += leftCurtainVel * dt;

  rightCurtainVel += (-11.5 * rightCurtainSway + rightImpulse * 28.0) * dt;
  rightCurtainVel *= Math.exp(-3.8 * dt);
  rightCurtainSway += rightCurtainVel * dt;
}

let cachedBackdrop: HTMLCanvasElement | null = null;
let cachedKey = '';

function paintMorningCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  const puffs = [
    { dx: -0.56, dy: 0.14, r: 0.56 },
    { dx: -0.22, dy: -0.1, r: 0.75 },
    { dx: 0.16, dy: -0.16, r: 0.84 },
    { dx: 0.54, dy: 0.06, r: 0.62 },
    { dx: 0.02, dy: 0.2, r: 0.68 },
  ];

  // Soft warm sunlit under-shadow
  for (const p of puffs) {
    const px = cx + p.dx * rx;
    const py = cy + (p.dy + 0.14) * ry;
    const rad = p.r * Math.max(rx * 0.6, ry * 0.95);
    const g = ctx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
    g.addColorStop(0, 'rgba(253, 224, 171, 0.52)');
    g.addColorStop(1, 'rgba(253, 224, 171, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous cream-white cloud crown
  for (const p of puffs) {
    const px = cx + p.dx * rx;
    const py = cy + p.dy * ry;
    const rad = p.r * Math.max(rx * 0.62, ry * 0.95);
    const g = ctx.createRadialGradient(px, py - rad * 0.25, rad * 0.08, px, py, rad);
    g.addColorStop(0, 'rgba(255, 254, 250, 0.94)');
    g.addColorStop(0.58, 'rgba(254, 246, 232, 0.58)');
    g.addColorStop(1, 'rgba(254, 246, 232, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

function buildStaticSeasideBackdrop(w: number, h: number): HTMLCanvasElement {
  const dpr = Math.min(window.devicePixelRatio || 1, w < 640 ? 1.5 : 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const scale = Math.max(0.55, Math.min(w, h) / 760);

  // Proportional, human-scale French balcony doors centered in the wall
  const archL = w * 0.27;
  const archR = w * 0.73;
  const archW = archR - archL;
  const archTop = h * 0.09;
  const horizonY = h * 0.43;
  const floorY = h * 0.65;

  // 1. Exterior Morning Sky & Coastal Ocean (Seen Through French Doors)
  const skyGrad = ctx.createLinearGradient(0, archTop, 0, horizonY);
  skyGrad.addColorStop(0, '#60a5fa');
  skyGrad.addColorStop(0.46, '#bae6fd');
  skyGrad.addColorStop(0.84, '#fef3c7');
  skyGrad.addColorStop(1, '#fde68a');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(archL - 4, archTop, archW + 8, horizonY - archTop + 2);

  // Warm Morning Sun Bloom Over Horizon
  const sunX = archL + archW * 0.64;
  const sunY = horizonY - h * 0.055;
  const sunBloom = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, archW * 0.46);
  sunBloom.addColorStop(0, 'rgba(255, 253, 235, 0.94)');
  sunBloom.addColorStop(0.32, 'rgba(254, 240, 138, 0.44)');
  sunBloom.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = sunBloom;
  ctx.fillRect(archL, archTop, archW, horizonY - archTop);

  // Fluffy Morning Clouds
  paintMorningCloud(ctx, archL + archW * 0.24, archTop + h * 0.08, 52 * scale, 20 * scale);
  paintMorningCloud(ctx, archL + archW * 0.76, archTop + h * 0.095, 58 * scale, 22 * scale);
  paintMorningCloud(ctx, archL + archW * 0.5, archTop + h * 0.055, 40 * scale, 16 * scale);

  // Distant Misty Coastal Headland & Lighthouse on Left Horizon
  ctx.fillStyle = '#689ab8';
  ctx.beginPath();
  ctx.moveTo(archL, horizonY);
  ctx.quadraticCurveTo(archL + archW * 0.16, horizonY - 20 * scale, archL + archW * 0.42, horizonY);
  ctx.closePath();
  ctx.fill();

  const lhX = archL + archW * 0.17;
  const lhBaseY = horizonY - 10 * scale;
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(lhX - 1.8 * scale, lhBaseY - 11 * scale, 3.6 * scale, 11 * scale);
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(lhX - 2.2 * scale, lhBaseY - 13 * scale, 4.4 * scale, 2.2 * scale);

  // Sparkling Coastal Sea
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, floorY);
  seaGrad.addColorStop(0, '#38bdf8');
  seaGrad.addColorStop(0.38, '#0ea5e9');
  seaGrad.addColorStop(0.78, '#0284c7');
  seaGrad.addColorStop(1, '#0369a1');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(archL - 4, horizonY, archW + 8, floorY - horizonY + 2);

  // French Door Center Mullion & Panes (Subtle, crisp architectural framing)
  const centerDoorX = w * 0.5;
  ctx.strokeStyle = 'rgba(255, 252, 247, 0.72)';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(centerDoorX, archTop + archW * 0.21);
  ctx.lineTo(centerDoorX, floorY);
  ctx.stroke();

  // Horizontal transom & glass mullions
  ctx.lineWidth = 1.4 * scale;
  ctx.strokeStyle = 'rgba(255, 252, 247, 0.45)';
  const transomY = archTop + archW * 0.21;
  ctx.beginPath();
  ctx.moveTo(archL, transomY);
  ctx.lineTo(archR, transomY);
  ctx.moveTo(archL, transomY + (floorY - transomY) * 0.34);
  ctx.lineTo(archR, transomY + (floorY - transomY) * 0.34);
  ctx.moveTo(archL, transomY + (floorY - transomY) * 0.68);
  ctx.lineTo(archR, transomY + (floorY - transomY) * 0.68);
  ctx.stroke();

  // Balcony Stone Terrace & Wrought-Iron Balustrade
  const railTopY = floorY - (floorY - horizonY) * 0.34;
  ctx.fillStyle = '#e7dccb';
  ctx.fillRect(archL, floorY - 8 * scale, archW, 10 * scale);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.0 * scale;
  ctx.beginPath();
  ctx.moveTo(archL, railTopY);
  ctx.lineTo(archR, railTopY);
  ctx.stroke();

  ctx.lineWidth = 1.1 * scale;
  for (let bx = archL + 8 * scale; bx < archR - 4 * scale; bx += 11 * scale) {
    ctx.beginPath();
    ctx.moveTo(bx, railTopY);
    ctx.lineTo(bx, floorY - 8 * scale);
    ctx.stroke();
  }

  // Terracotta Balcony Planter Boxes with Natural Trailing Foliage & Soft Coral/Cream Blossoms
  const boxPositions = [archL + archW * 0.23, archL + archW * 0.77];
  const boxW = archW * 0.25;
  for (const bxCenter of boxPositions) {
    const bx0 = bxCenter - boxW * 0.5;
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(bx0, railTopY - 3 * scale, boxW, 7 * scale);
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(bx0 - 1.5 * scale, railTopY - 4 * scale, boxW + 3 * scale, 2 * scale);

    const tufts = 11;
    for (let t = 0; t < tufts; t++) {
      const u = (t + 0.5) / tufts;
      const fx = bx0 + u * boxW;
      const fy = railTopY - (5 + seededUnit(t * 7 + bxCenter) * 5) * scale;
      ctx.fillStyle = t % 2 === 0 ? '#166534' : '#22c55e';
      ctx.beginPath();
      ctx.arc(fx, fy, (4.2 + (t % 3) * 0.8) * scale, 0, Math.PI * 2);
      ctx.fill();

      if (t % 2 === 0) {
        ctx.fillStyle = t % 4 === 0 ? '#fda4af' : '#fef3c7';
        ctx.beginPath();
        ctx.arc(fx + 1.2 * scale, fy - 1.8 * scale, 2.2 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 2. Warm Sunlit Plaster Walls & Wainscoting
  const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
  wallGrad.addColorStop(0, '#f2e8dc');
  wallGrad.addColorStop(0.65, '#e6d6c3');
  wallGrad.addColorStop(1, '#d8c4ac');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, archL, floorY);
  ctx.fillRect(archR, 0, w - archR, floorY);
  ctx.fillRect(0, 0, w, archTop + 12 * scale);

  // Soft corner ambient shading
  const leftShade = ctx.createLinearGradient(0, 0, archL * 0.45, 0);
  leftShade.addColorStop(0, 'rgba(68, 48, 34, 0.13)');
  leftShade.addColorStop(1, 'rgba(68, 48, 34, 0)');
  ctx.fillStyle = leftShade;
  ctx.fillRect(0, 0, archL * 0.45, floorY);

  const rightShade = ctx.createLinearGradient(w, 0, w - (w - archR) * 0.45, 0);
  rightShade.addColorStop(0, 'rgba(68, 48, 34, 0.13)');
  rightShade.addColorStop(1, 'rgba(68, 48, 34, 0)');
  ctx.fillStyle = rightShade;
  ctx.fillRect(w - (w - archR) * 0.45, 0, (w - archR) * 0.45, floorY);

  // Chair-rail wainscoting molding
  const wainscotY = floorY - h * 0.13;
  ctx.fillStyle = '#cbb498';
  ctx.fillRect(0, wainscotY, archL, 4 * scale);
  ctx.fillRect(archR, wainscotY, w - archR, 4 * scale);

  // Arched French Door Outer Timber Frame
  ctx.strokeStyle = '#fffcf7';
  ctx.lineWidth = 8 * scale;
  const archRadius = archW * 0.5;
  const archSpringY = archTop + archRadius * 0.42;
  ctx.beginPath();
  ctx.moveTo(archL, floorY);
  ctx.lineTo(archL, archSpringY);
  ctx.ellipse(archL + archW * 0.5, archSpringY, archW * 0.5, archRadius * 0.42, 0, Math.PI, 0);
  ctx.lineTo(archR, floorY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(120, 90, 65, 0.22)';
  ctx.lineWidth = 1.5 * scale;
  ctx.stroke();

  // 3. Honey-Oak Hardwood Floor & Diagonal Morning Sunbeam Pool
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
  floorGrad.addColorStop(0, '#c68e5c');
  floorGrad.addColorStop(0.5, '#a1693b');
  floorGrad.addColorStop(1, '#7a4b26');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, w, h - floorY);

  ctx.strokeStyle = 'rgba(58, 30, 12, 0.22)';
  ctx.lineWidth = 1 * scale;
  for (let fy = floorY + 12 * scale; fy < h; fy += 16 * scale) {
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.lineTo(w, fy);
    ctx.stroke();
  }
  for (let i = -4; i <= 4; i++) {
    const topX = w * 0.5 + i * (w * 0.11);
    const botX = w * 0.5 + i * (w * 0.18);
    ctx.beginPath();
    ctx.moveTo(topX, floorY);
    ctx.lineTo(botX, h);
    ctx.stroke();
  }

  // Warm Golden Sunbeam Pool on Floor
  const sunPoolGrad = ctx.createLinearGradient(0, floorY, 0, h);
  sunPoolGrad.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
  sunPoolGrad.addColorStop(0.7, 'rgba(254, 240, 138, 0.18)');
  sunPoolGrad.addColorStop(1, 'rgba(254, 240, 138, 0.04)');
  ctx.fillStyle = sunPoolGrad;
  ctx.beginPath();
  ctx.moveTo(archL + 6 * scale, floorY);
  ctx.lineTo(archR - 6 * scale, floorY);
  ctx.lineTo(archR + 75 * scale, h);
  ctx.lineTo(archL - 75 * scale, h);
  ctx.closePath();
  ctx.fill();

  // 4. Left Waist-High Mid-Century Walnut Credenza / Sideboard + Framed Coastal Art + Warm Lamp
  const credW = Math.max(54, archL * 0.76);
  const credX = Math.max(10, archL * 0.11);
  const credH = h * 0.145;
  const credTopY = floorY - credH - 14 * scale;

  // Framed coastal watercolor artwork hanging above the credenza
  const artW = credW * 0.58;
  const artH = h * 0.12;
  const artX = credX + (credW - artW) * 0.5;
  const artY = credTopY - artH - 36 * scale;
  ctx.fillStyle = '#784428';
  ctx.fillRect(artX - 3 * scale, artY - 3 * scale, artW + 6 * scale, artH + 6 * scale);
  const artGrad = ctx.createLinearGradient(artX, artY, artX, artY + artH);
  artGrad.addColorStop(0, '#bae6fd');
  artGrad.addColorStop(0.55, '#fef3c7');
  artGrad.addColorStop(0.56, '#38bdf8');
  artGrad.addColorStop(1, '#0284c7');
  ctx.fillStyle = artGrad;
  ctx.fillRect(artX, artY, artW, artH);

  // Credenza tapered wooden legs & shadow
  ctx.fillStyle = 'rgba(42, 22, 10, 0.24)';
  ctx.beginPath();
  ctx.ellipse(credX + credW * 0.5, floorY + 2 * scale, credW * 0.52, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3e2112';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(credX + 10 * scale, credTopY + credH);
  ctx.lineTo(credX + 6 * scale, floorY + 2 * scale);
  ctx.moveTo(credX + credW - 10 * scale, credTopY + credH);
  ctx.lineTo(credX + credW - 6 * scale, floorY + 2 * scale);
  ctx.stroke();

  // Credenza walnut body & drawer doors
  const credGrad = ctx.createLinearGradient(credX, 0, credX + credW, 0);
  credGrad.addColorStop(0, '#4a2916');
  credGrad.addColorStop(0.7, '#6b3e21');
  credGrad.addColorStop(1, '#854d2b');
  ctx.fillStyle = credGrad;
  ctx.beginPath();
  ctx.roundRect(credX, credTopY, credW, credH, 4 * scale);
  ctx.fill();

  ctx.strokeStyle = 'rgba(34, 18, 8, 0.45)';
  ctx.lineWidth = 1.2 * scale;
  ctx.strokeRect(credX + 5 * scale, credTopY + 5 * scale, credW * 0.46, credH - 10 * scale);
  ctx.strokeRect(credX + credW * 0.52, credTopY + 5 * scale, credW * 0.43, credH - 10 * scale);

  // Warm Ceramic Table Lamp & Stack of Books on Credenza
  const lampX = credX + credW * 0.72;
  const lampY = credTopY - 22 * scale;
  const lampGlow = ctx.createRadialGradient(lampX, lampY + 6 * scale, 2, lampX, lampY + 6 * scale, 48 * scale);
  lampGlow.addColorStop(0, 'rgba(254, 249, 195, 0.76)');
  lampGlow.addColorStop(0.45, 'rgba(253, 224, 71, 0.25)');
  lampGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(lampX, lampY + 6 * scale, 48 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.ellipse(lampX, credTopY - 5 * scale, 6 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(lampX - 8 * scale, lampY);
  ctx.lineTo(lampX + 8 * scale, lampY);
  ctx.lineTo(lampX + 12 * scale, lampY + 11 * scale);
  ctx.lineTo(lampX - 12 * scale, lampY + 11 * scale);
  ctx.closePath();
  ctx.fill();

  // Horizontal book stack on left of credenza
  ctx.fillStyle = '#e07a8f';
  ctx.fillRect(credX + 10 * scale, credTopY - 4 * scale, 24 * scale, 4 * scale);
  ctx.fillStyle = '#faf5ee';
  ctx.fillRect(credX + 12 * scale, credTopY - 8 * scale, 20 * scale, 4 * scale);

  // 5. Right Proportional Oak Bookshelf & Trailing Pothos Vine
  const shelfX = archR + Math.max(12, (w - archR) * 0.14);
  const shelfW = Math.max(54, (w - archR) * 0.72);
  const shelfTopY = h * 0.24;
  const shelfH = floorY - shelfTopY + 6 * scale;

  ctx.fillStyle = '#5c331d';
  ctx.beginPath();
  ctx.roundRect(shelfX, shelfTopY, shelfW, shelfH, 4 * scale);
  ctx.fill();

  ctx.fillStyle = '#3b2011';
  ctx.fillRect(shelfX + 4 * scale, shelfTopY + 5 * scale, shelfW - 8 * scale, shelfH - 9 * scale);

  // Muted, editorial book palette (sage, dusty rose, cream, slate, terracotta, ochre)
  const bookColors = ['#d4a373', '#e07a8f', '#84a59d', '#f5ebe0', '#6d8299', '#c97a63', '#e9c46a'];
  const rowStep = 32 * scale;
  for (let sy = shelfTopY + 30 * scale; sy < floorY - 6 * scale; sy += rowStep) {
    ctx.fillStyle = '#784428';
    ctx.fillRect(shelfX + 3 * scale, sy, shelfW - 6 * scale, 3.5 * scale);

    let bx = shelfX + 7 * scale;
    let bIdx = Math.round(sy * 3);
    while (bx < shelfX + shelfW - 14 * scale) {
      // Occasional natural shelf gap or leaning book
      if (bIdx % 7 === 0) {
        bx += 7 * scale;
        bIdx++;
        continue;
      }
      const bw = (5.5 + (bIdx % 3) * 1.8) * scale;
      const bh = (16 + (bIdx % 5) * 2.2) * scale;
      ctx.fillStyle = bookColors[bIdx % bookColors.length];
      ctx.fillRect(bx, sy - bh, bw, bh);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(bx + 1 * scale, sy - bh + 3 * scale, bw - 2 * scale, 1.2 * scale);
      bx += bw + 1.8 * scale;
      bIdx++;
    }
  }

  // Trailing Pothos Plant Sitting on Top of Bookshelf
  const plantX = shelfX + shelfW * 0.28;
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(plantX - 9 * scale, shelfTopY - 14 * scale);
  ctx.lineTo(plantX + 9 * scale, shelfTopY - 14 * scale);
  ctx.lineTo(plantX + 7 * scale, shelfTopY);
  ctx.lineTo(plantX - 7 * scale, shelfTopY);
  ctx.closePath();
  ctx.fill();

  for (let l = 0; l < 9; l++) {
    const lx = plantX - 12 * scale + l * 3.5 * scale;
    const ly = shelfTopY - 14 * scale + Math.pow(l / 8, 1.4) * 34 * scale;
    ctx.fillStyle = l % 2 === 0 ? '#15803d' : '#22c55e';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 5.5 * scale, 3.5 * scale, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Foreground Braided Pastel Area Rug & Low Oak Coffee Table
  const rugX = w * 0.5;
  const rugY = floorY + (h - floorY) * 0.52;
  const rugRx = w * 0.28;
  const rugRy = (h - floorY) * 0.42;

  ctx.fillStyle = 'rgba(42, 22, 10, 0.18)';
  ctx.beginPath();
  ctx.ellipse(rugX, rugY + 4 * scale, rugRx * 1.01, rugRy * 1.01, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#faf5ee';
  ctx.beginPath();
  ctx.ellipse(rugX, rugY, rugRx, rugRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e07a8f';
  ctx.lineWidth = 4 * scale;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(224, 122, 143, 0.3)';
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  ctx.ellipse(rugX, rugY, rugRx * 0.85, rugRy * 0.85, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Properly Scaled Low Oak Coffee Table (Right of Center, x = 0.57w)
  const tableX = w * 0.575;
  const tableY = floorY + (h - floorY) * 0.33;
  const tableRx = 66 * scale;
  const tableRy = 22 * scale;

  // Table soft floor shadow
  ctx.fillStyle = 'rgba(42, 22, 10, 0.22)';
  ctx.beginPath();
  ctx.ellipse(tableX, tableY + 34 * scale, tableRx * 0.92, tableRy * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Four angled wooden table legs
  ctx.strokeStyle = '#4a2916';
  ctx.lineWidth = 4 * scale;
  ctx.lineCap = 'round';
  const legOffsets = [-0.65, -0.25, 0.25, 0.65];
  for (const off of legOffsets) {
    ctx.beginPath();
    ctx.moveTo(tableX + off * tableRx, tableY + 6 * scale);
    ctx.lineTo(tableX + off * tableRx * 1.08, tableY + 34 * scale);
    ctx.stroke();
  }

  // Table rim thickness & sunlit tabletop
  ctx.fillStyle = '#784428';
  ctx.beginPath();
  ctx.ellipse(tableX, tableY + 3 * scale, tableRx, tableRy, 0, 0, Math.PI * 2);
  ctx.fill();

  const topGrad = ctx.createRadialGradient(
    tableX - tableRx * 0.2,
    tableY - tableRy * 0.2,
    6 * scale,
    tableX,
    tableY,
    tableRx
  );
  topGrad.addColorStop(0, '#dba472');
  topGrad.addColorStop(1, '#b57947');
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.ellipse(tableX, tableY, tableRx, tableRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(254, 243, 199, 0.65)';
  ctx.lineWidth = 1.4 * scale;
  ctx.stroke();

  // Open Sketchbook with Curved Pages & Stoneware Mug
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(tableX - 22 * scale, tableY - 1 * scale, 18 * scale, 7.5 * scale, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1 * scale;
  ctx.beginPath();
  ctx.moveTo(tableX - 22 * scale, tableY - 8 * scale);
  ctx.lineTo(tableX - 22 * scale, tableY + 6 * scale);
  ctx.stroke();

  // Ceramic mug
  const mugX = tableX + 20 * scale;
  const mugY = tableY - 2 * scale;
  ctx.fillStyle = '#e07a8f';
  ctx.beginPath();
  ctx.roundRect(mugX - 6 * scale, mugY - 11 * scale, 12 * scale, 12 * scale, 2.5 * scale);
  ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.ellipse(mugX, mugY - 11 * scale, 6 * scale, 2.2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

export function drawMorningSeasideScene({
  ctx,
  w,
  h,
  timeSec,
  pointer,
}: SceneRenderContext): void {
  const key = `${w}x${h}`;
  if (!cachedBackdrop || cachedKey !== key) {
    cachedBackdrop = buildStaticSeasideBackdrop(w, h);
    cachedKey = key;
  }

  updateCurtainPhysics(timeSec, pointer);

  const scale = Math.max(0.55, Math.min(w, h) / 760);
  const archL = w * 0.27;
  const archR = w * 0.73;
  const archW = archR - archL;
  const archTop = h * 0.09;
  const horizonY = h * 0.43;
  const floorY = h * 0.65;

  // 1. Blit Cached 4K Sunlit Room & Balcony Backdrop
  ctx.drawImage(cachedBackdrop, 0, 0, w, h);

  // 2. Gliding Seagulls Over the Morning Sea
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.4 * scale;
  ctx.lineCap = 'round';
  for (const b of SEAGULLS) {
    const bx = archL + (((b.baseX + timeSec * b.speed) % 0.88) + 0.06) * archW;
    const by = b.baseY * h + Math.sin(timeSec * 1.8 + b.phase) * 4 * scale;
    const span = 6.5 * b.scale * scale;
    const flap = Math.sin(timeSec * 5.2 + b.phase) * (span * 0.48);

    ctx.beginPath();
    ctx.moveTo(bx - span, by - flap);
    ctx.quadraticCurveTo(bx - span * 0.4, by - span * 0.35, bx, by);
    ctx.quadraticCurveTo(bx + span * 0.4, by - span * 0.35, bx + span, by - flap);
    ctx.stroke();
  }

  // 3. Sparkling Ocean Sun-Glints & Detailed Coastal Sloop Sailboat (No Emoji!)
  const sunPathX = archL + archW * 0.64;
  for (let wy = horizonY + 4 * scale; wy < floorY - 22 * scale; wy += 4 * scale) {
    const depth = (wy - horizonY) / Math.max(1, floorY - horizonY);
    const waveShift = Math.sin(timeSec * 2.1 + wy * 0.14) * (6 + depth * 12) * scale;
    const glintW = (10 + depth * 22) * scale * (0.7 + 0.3 * Math.sin(timeSec * 3.2 + wy));
    ctx.fillStyle = `rgba(255, 253, 235, ${(0.35 + (1 - depth) * 0.25).toFixed(2)})`;
    ctx.fillRect(sunPathX + waveShift - glintW * 0.5, wy, glintW, 1.3 * scale);
  }

  // Detailed Coastal Sailboat with Jib, Mainsail, Hull Sheer & Trailing V-Wake
  const boatX = archL + (((0.22 + timeSec * 0.0075) % 0.72) + 0.14) * archW;
  const boatY = horizonY + 18 * scale + Math.sin(timeSec * 2.1) * 1.4 * scale;
  const bScale = scale * 1.05;

  // Foamy V-shaped wake trailing behind the stern
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.lineWidth = 1.2 * bScale;
  ctx.beginPath();
  ctx.moveTo(boatX - 11 * bScale, boatY + 4 * bScale);
  ctx.lineTo(boatX - 38 * bScale, boatY + 1.5 * bScale);
  ctx.moveTo(boatX - 11 * bScale, boatY + 4.5 * bScale);
  ctx.lineTo(boatX - 34 * bScale, boatY + 7.5 * bScale);
  ctx.stroke();

  // Waterline reflection shadow under hull
  ctx.fillStyle = 'rgba(3, 105, 161, 0.45)';
  ctx.beginPath();
  ctx.ellipse(boatX + 2 * bScale, boatY + 5 * bScale, 15 * bScale, 2.5 * bScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Curved white-and-navy yacht hull
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(boatX - 12 * bScale, boatY + 1 * bScale);
  ctx.quadraticCurveTo(boatX + 3 * bScale, boatY + 2.5 * bScale, boatX + 16 * bScale, boatY - 0.5 * bScale);
  ctx.lineTo(boatX + 12 * bScale, boatY + 4.5 * bScale);
  ctx.lineTo(boatX - 10 * bScale, boatY + 4.5 * bScale);
  ctx.closePath();
  ctx.fill();

  // Navy waterline stripe
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(boatX - 10 * bScale, boatY + 3.2 * bScale, 22 * bScale, 1.3 * bScale);

  // Wooden mast & boom
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.3 * bScale;
  ctx.beginPath();
  ctx.moveTo(boatX + 2 * bScale, boatY + 1 * bScale);
  ctx.lineTo(boatX + 2 * bScale, boatY - 22 * bScale);
  ctx.moveTo(boatX + 2 * bScale, boatY - 2 * bScale);
  ctx.lineTo(boatX - 10 * bScale, boatY - 2 * bScale);
  ctx.stroke();

  // Billowing Mainsail (aft, shaded warm cream)
  ctx.fillStyle = '#fefce8';
  ctx.beginPath();
  ctx.moveTo(boatX + 1.5 * bScale, boatY - 21 * bScale);
  ctx.quadraticCurveTo(boatX - 7 * bScale, boatY - 12 * bScale, boatX - 10 * bScale, boatY - 2.5 * bScale);
  ctx.lineTo(boatX + 1.5 * bScale, boatY - 2.5 * bScale);
  ctx.closePath();
  ctx.fill();

  // Billowing Forward Jib Sail (bright white sunlit curve)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(boatX + 2.5 * bScale, boatY - 19 * bScale);
  ctx.quadraticCurveTo(boatX + 11 * bScale, boatY - 10 * bScale, boatX + 14.5 * bScale, boatY - 1 * bScale);
  ctx.lineTo(boatX + 2.5 * bScale, boatY - 1.5 * bScale);
  ctx.closePath();
  ctx.fill();

  // 4. Translucent Sheer Chiffon Curtains Billowing in the Sea & Cursor Breeze
  const curtainTop = archTop + archW * 0.14;
  const curtainBot = floorY - 2 * scale;
  const curtainH = curtainBot - curtainTop;

  const drawSheerCurtain = (isLeft: boolean, sway: number) => {
    const baseW = 40 * scale;
    const anchorX = isLeft ? archL + 4 * scale : archR - 4 * scale;
    const dir = isLeft ? 1 : -1;

    ctx.save();
    const grad = ctx.createLinearGradient(
      anchorX,
      0,
      anchorX + dir * (baseW + Math.abs(sway) * 170 * scale),
      0
    );
    grad.addColorStop(0, 'rgba(255, 253, 248, 0.9)');
    grad.addColorStop(0.55, 'rgba(255, 251, 242, 0.64)');
    grad.addColorStop(1, 'rgba(254, 249, 235, 0.22)');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(anchorX, curtainTop);
    ctx.lineTo(anchorX + dir * baseW, curtainTop);

    const steps = 18;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const y = curtainTop + u * curtainH;
      const billow =
        Math.sin(u * Math.PI) * (sway * 250 * scale + Math.sin(timeSec * 2.1 + u * 4) * 4.5 * scale);
      const x = anchorX + dir * (baseW * (1 + u * 0.2)) + billow;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(anchorX, curtainBot);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(214, 197, 174, 0.32)';
    ctx.lineWidth = 1.1 * scale;
    for (let f = 1; f <= 3; f++) {
      const fu = f / 4;
      ctx.beginPath();
      ctx.moveTo(anchorX + dir * baseW * fu, curtainTop);
      ctx.quadraticCurveTo(
        anchorX + dir * baseW * fu + sway * 150 * scale,
        curtainTop + curtainH * 0.5,
        anchorX + dir * baseW * (fu * 1.12) + sway * 100 * scale,
        curtainBot
      );
      ctx.stroke();
    }
    ctx.restore();
  };

  drawSheerCurtain(true, leftCurtainSway);
  drawSheerCurtain(false, rightCurtainSway);

  // 5. Rising Coffee Steam & Floating Morning Sunbeam Dust Motes
  const mugX = w * 0.575 + 20 * scale;
  const mugY = floorY + (h - floorY) * 0.33 - 14 * scale;
  for (let s = 0; s < 3; s++) {
    const phase = (timeSec * 0.45 + s * 0.33) % 1;
    const sy = mugY - phase * 28 * scale;
    const sx = mugX + Math.sin(timeSec * 2.5 + s * 2 + phase * 5) * 4.5 * scale;
    const alpha = Math.sin(phase * Math.PI) * 0.55;
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.6 * scale, 0, Math.PI);
    ctx.stroke();
  }

  for (let m = 0; m < 22; m++) {
    const mx =
      archL +
      (((seededUnit(m * 7 + 1) * archW + Math.sin(timeSec * 0.6 + m) * 18 * scale) % archW) +
        archW) %
        archW;
    const my =
      archTop +
      h * 0.1 +
      seededUnit(m * 7 + 2) * (h * 0.78) +
      Math.cos(timeSec * 0.8 + m * 1.3) * 8 * scale;
    const glow = 0.25 + 0.55 * Math.max(0, Math.sin(timeSec * 2.0 + m * 1.9));
    ctx.fillStyle = `rgba(254, 249, 195, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(mx, my, 1.4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Hero-Proportioned Sleeping Ginger Tabby Cat on Plush Knit Cushion (Left of Coffee Table)
  const catX = w * 0.405;
  const catY = floorY + (h - floorY) * 0.48;
  const cScale = scale * 1.35; // Properly scaled relative to the coffee table and doors
  const cursorDist = Math.hypot(pointer.x * w - catX, pointer.y * h - catY);
  const isPetted = cursorDist < 120 * scale;
  const breathe = Math.sin(timeSec * (isPetted ? 2.8 : 1.9)) * 1.8 * cScale;

  // Plush rose-velvet cushion shadow & body
  ctx.fillStyle = 'rgba(42, 22, 10, 0.24)';
  ctx.beginPath();
  ctx.ellipse(catX, catY + 10 * cScale, 42 * cScale, 15 * cScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const cushGrad = ctx.createRadialGradient(
    catX - 8 * cScale,
    catY + 3 * cScale,
    5 * cScale,
    catX,
    catY + 6 * cScale,
    40 * cScale
  );
  cushGrad.addColorStop(0, '#f4a2b2');
  cushGrad.addColorStop(0.75, '#d96b82');
  cushGrad.addColorStop(1, '#ad3e56');
  ctx.fillStyle = cushGrad;
  ctx.beginPath();
  ctx.ellipse(catX, catY + 6 * cScale, 39 * cScale, 14 * cScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cushion piping trim
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)';
  ctx.lineWidth = 1.2 * cScale;
  ctx.beginPath();
  ctx.ellipse(catX, catY + 5 * cScale, 37 * cScale, 12.5 * cScale, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Curled-up ginger tabby torso & haunches
  const furGrad = ctx.createRadialGradient(
    catX - 4 * cScale,
    catY - 8 * cScale - breathe,
    4 * cScale,
    catX + 2 * cScale,
    catY - 2 * cScale,
    28 * cScale
  );
  furGrad.addColorStop(0, '#fed7aa');
  furGrad.addColorStop(0.5, '#fb923c');
  furGrad.addColorStop(1, '#c2410c');
  ctx.fillStyle = furGrad;
  ctx.beginPath();
  ctx.ellipse(
    catX + 2 * cScale,
    catY - 3 * cScale - breathe * 0.5,
    25 * cScale,
    13.5 * cScale - breathe * 0.3,
    -0.06,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Warm morning sunlight rim-light along the top of the cat's back
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.65)';
  ctx.lineWidth = 1.3 * cScale;
  ctx.beginPath();
  ctx.ellipse(
    catX + 2 * cScale,
    catY - 3.5 * cScale - breathe * 0.5,
    24.5 * cScale,
    13 * cScale,
    -0.06,
    Math.PI * 1.1,
    Math.PI * 1.9
  );
  ctx.stroke();

  // Tabby mackerel stripes along back
  ctx.strokeStyle = 'rgba(154, 52, 18, 0.42)';
  ctx.lineWidth = 2.4 * cScale;
  ctx.lineCap = 'round';
  for (let st = -1; st <= 2; st++) {
    ctx.beginPath();
    ctx.arc(catX + st * 5.5 * cScale, catY - 4 * cScale - breathe * 0.5, 7 * cScale, -1.25, 0.35);
    ctx.stroke();
  }

  // Tucked cream front paw
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.ellipse(catX - 11 * cScale, catY + 5 * cScale, 5.5 * cScale, 3.2 * cScale, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Cat Head, White Muzzle Patch & Pointed Tabby Ears
  const headX = catX - 16 * cScale;
  const headY = catY - 5 * cScale - breathe * 0.4;
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.arc(headX, headY, 10.5 * cScale, 0, Math.PI * 2);
  ctx.fill();

  // Soft cream cheek/muzzle patch
  ctx.fillStyle = '#ffedd5';
  ctx.beginPath();
  ctx.ellipse(headX, headY + 3.5 * cScale, 6.2 * cScale, 4.2 * cScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right Ears (cute ear twitch when cursor hovers nearby)
  const earTwitch =
    isPetted || Math.sin(timeSec * 4.2) > 0.94 ? Math.sin(timeSec * 14) * 1.4 * cScale : 0;
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.moveTo(headX - 8.5 * cScale, headY - 5 * cScale);
  ctx.lineTo(headX - 7.5 * cScale + earTwitch, headY - 16 * cScale);
  ctx.lineTo(headX - 1.5 * cScale, headY - 8.5 * cScale);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(headX + 8.5 * cScale, headY - 5 * cScale);
  ctx.lineTo(headX + 7.5 * cScale, headY - 15.5 * cScale);
  ctx.lineTo(headX + 1.5 * cScale, headY - 8.5 * cScale);
  ctx.closePath();
  ctx.fill();

  // Inner pink ear triangles
  ctx.fillStyle = '#fda4af';
  ctx.beginPath();
  ctx.moveTo(headX - 6.8 * cScale, headY - 6 * cScale);
  ctx.lineTo(headX - 6.4 * cScale + earTwitch, headY - 13 * cScale);
  ctx.lineTo(headX - 2.6 * cScale, headY - 8.2 * cScale);
  ctx.closePath();
  ctx.fill();

  // Closed peaceful crescent eyes, pink nose & fine whiskers
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 1.3 * cScale;
  ctx.beginPath();
  ctx.arc(headX - 3.6 * cScale, headY - 1.2 * cScale, 2.3 * cScale, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(headX + 3.6 * cScale, headY - 1.2 * cScale, 2.3 * cScale, 0.15, Math.PI - 0.15);
  ctx.stroke();

  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(headX, headY + 2 * cScale, 1.4 * cScale, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 0.8 * cScale;
  ctx.beginPath();
  ctx.moveTo(headX - 5 * cScale, headY + 2.5 * cScale);
  ctx.lineTo(headX - 13 * cScale, headY + 1.5 * cScale);
  ctx.moveTo(headX - 5 * cScale, headY + 4 * cScale);
  ctx.lineTo(headX - 12.5 * cScale, headY + 4.8 * cScale);
  ctx.moveTo(headX + 5 * cScale, headY + 2.5 * cScale);
  ctx.lineTo(headX + 13 * cScale, headY + 1.5 * cScale);
  ctx.moveTo(headX + 5 * cScale, headY + 4 * cScale);
  ctx.lineTo(headX + 12.5 * cScale, headY + 4.8 * cScale);
  ctx.stroke();

  // Fluffy Striped Tail Curled Around Cushion (Wags Happily When Cursor Approaches)
  const tailWag = Math.sin(timeSec * (isPetted ? 4.4 : 1.7)) * (isPetted ? 6.5 : 2.8) * cScale;
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 6 * cScale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(catX + 19 * cScale, catY + 2 * cScale);
  ctx.quadraticCurveTo(
    catX + 31 * cScale,
    catY + 8 * cScale,
    catX + 12 * cScale + tailWag,
    catY + 11 * cScale
  );
  ctx.stroke();
}