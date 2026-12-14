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

function paintWinterCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
): void {
  const x0 = Math.max(0, Math.floor(cx - rx * 1.4));
  const x1 = Math.min(ctx.canvas.width, Math.ceil(cx + rx * 1.4));
  const y0 = Math.max(0, Math.floor(cy - ry * 1.4));
  const y1 = Math.min(ctx.canvas.height, Math.ceil(cy + ry * 1.3));

  for (let py = y0; py < y1; py++) {
    const ny = (py - cy) / Math.max(1, ry);
    for (let px = x0; px < x1; px++) {
      const nx = (px - cx) / Math.max(1, rx);
      const radial = Math.hypot(nx * 0.9, ny > 0 ? ny * 1.4 : ny * 0.95);
      if (radial > 1.28) continue;

      const detail = fbm2D(px * 0.06, py * 0.08, seed);
      const density = 1.0 - radial + (detail - 0.47) * 0.85;
      if (density <= 0.05) continue;

      const alpha = Math.min(0.85, density * 1.6);
      ctx.fillStyle =
        density - ny * 0.3 > 0.52
          ? `rgba(125, 155, 204, ${alpha.toFixed(2)})`
          : `rgba(38, 60, 102, ${alpha.toFixed(2)})`;
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

function paintSnowCap(ctx: CanvasRenderingContext2D, x: number, y: number, width: number): void {
  for (let dx = 0; dx < width; dx++) {
    const u = dx / Math.max(1, width - 1);
    const pillow = Math.sin(u * Math.PI) * 2.2 + fbm2D((x + dx) * 0.14, y * 0.14, 53) * 1.8;
    const h = Math.max(1, Math.round(pillow));
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x + dx, y - h + 1, 1, h);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x + dx, y + 1, 1, 1);
  }
}

function buildStaticCatSnowBackdrop(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  const horizonY = Math.round(h * 0.56);
  const vanishX = Math.round(w * 0.42);

  // 1. Deep Cozy Winter Night Sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#060c1f');
  skyGrad.addColorStop(0.55, '#112147');
  skyGrad.addColorStop(1, '#1d366b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY + 2);

  // Soft Pale Winter Moon in Upper Left Sky
  const moonX = Math.round(w * 0.16);
  const moonY = Math.round(h * 0.14);
  const moonR = Math.max(10, Math.round(Math.min(w, h) * 0.048));
  const moonHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 4.2);
  moonHalo.addColorStop(0, 'rgba(224, 242, 254, 0.55)');
  moonHalo.addColorStop(0.4, 'rgba(147, 197, 253, 0.18)');
  moonHalo.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = moonHalo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  // Organic Winter Night Clouds
  paintWinterCloud(ctx, w * 0.24, h * 0.17, w * 0.14, h * 0.048, 17);
  paintWinterCloud(ctx, w * 0.62, h * 0.12, w * 0.16, h * 0.052, 31);
  paintWinterCloud(ctx, w * 0.85, h * 0.21, w * 0.12, h * 0.042, 47);

  // 2. Old-Town Winter Apartment Skyline with Snow-Capped Roofs & Warm Lit Windows
  const bldgCount = Math.max(14, Math.floor(w / 34));
  for (let i = 0; i < bldgCount; i++) {
    const bx = Math.round((i / bldgCount) * w);
    const bw = Math.ceil(w / bldgCount) + 1;
    const bh = Math.round(h * (0.14 + seededUnit(i * 11 + 1) * 0.22));
    const by = horizonY - bh;

    // Facade shading
    ctx.fillStyle = i % 3 === 0 ? '#111d38' : i % 3 === 1 ? '#162647' : '#1b2e54';
    ctx.fillRect(bx, by, bw, bh);

    // Subtle vertical architectural shadow edge
    ctx.fillStyle = '#0b1429';
    ctx.fillRect(bx + bw - 2, by, 2, bh);

    // Chimneys on select roofs
    if (i % 3 === 1 && bw > 14) {
      ctx.fillStyle = '#0f1a33';
      ctx.fillRect(bx + 4, by - 7, 5, 7);
      paintSnowCap(ctx, bx + 3, by - 7, 7);
    }

    // Pillowy snow cap along roofline
    paintSnowCap(ctx, bx - 1, by, bw + 2);

    // Warm glowing apartment windows with sills
    for (let wy = by + 7; wy < horizonY - 8; wy += 11) {
      for (let wx = bx + 4; wx < bx + bw - 6; wx += 9) {
        const seed = hash2D(wx, wy, 19);
        if (seed < 0.36) {
          // Warm window glow halo
          ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
          ctx.fillRect(wx - 1, wy - 1, 6, 8);
          // Lit pane
          ctx.fillStyle = seed < 0.18 ? '#fde68a' : '#fbbf24';
          ctx.fillRect(wx, wy, 4, 6);
          // Window cross-frame
          ctx.fillStyle = '#451a03';
          ctx.fillRect(wx + 2, wy, 1, 6);
          ctx.fillRect(wx, wy + 3, 4, 1);
          // Snow-dusted sill
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(wx - 1, wy + 6, 6, 1);
        } else if (seed < 0.62) {
          // Unlit dark glass pane
          ctx.fillStyle = '#0a1224';
          ctx.fillRect(wx, wy, 4, 6);
        }
      }
    }
  }

  // 3. Snow-Blanketed Sidewalk & Street Receding in Perspective
  const snowGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  snowGrad.addColorStop(0, '#1a2d54');
  snowGrad.addColorStop(0.45, '#2b4578');
  snowGrad.addColorStop(1, '#3d5c96');
  ctx.fillStyle = snowGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Subtle Snow Drift Texture & Moonlit Ice Glints on Street
  for (let py = horizonY + 1; py < h; py += 2) {
    const depth = (py - horizonY) / Math.max(1, h - horizonY);
    for (let px = 0; px < w; px += 2) {
      const n = fbm2D(px * 0.028, py * 0.055, 83);
      if (n > 0.6) {
        ctx.fillStyle = `rgba(226, 232, 240, ${(0.08 + depth * 0.12).toFixed(3)})`;
        ctx.fillRect(px, py, 2, 1);
      } else if (n < 0.34) {
        ctx.fillStyle = 'rgba(15, 28, 56, 0.22)';
        ctx.fillRect(px, py, 2, 1);
      }
    }
  }

  // Perspective Sidewalk Curb & Snowbanks
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(vanishX - 8, horizonY);
  ctx.lineTo(Math.round(w * 0.08), h);
  ctx.moveTo(vanishX + 12, horizonY);
  ctx.lineTo(Math.round(w * 0.82), h);
  ctx.stroke();

  // Tiny Cat Pawprints Leading from Left Sidewalk toward the Foreground Lamp
  const lampBaseX = Math.round(w * 0.7);
  const lampBaseY = Math.round(h * 0.74);
  ctx.fillStyle = 'rgba(15, 28, 56, 0.45)';
  for (let p = 0; p < 16; p++) {
    const u = p / 15;
    const px = Math.round(w * 0.38 + (lampBaseX - 24 - w * 0.38) * u);
    const py = Math.round(horizonY + 10 + (lampBaseY - horizonY - 10) * u + (p % 2 === 0 ? -1.5 : 1.5));
    ctx.fillRect(px, py, 2, 1);
  }

  // 4. Cozy Glass & Iron Bus Shelter on Left Sidewalk
  const shX = Math.round(w * 0.22);
  const shY = Math.round(horizonY - h * 0.03);
  const shW = Math.round(w * 0.075);
  const shH = Math.round(h * 0.11);

  // Soft warm interior shelter glow
  const shGlow = ctx.createRadialGradient(
    shX + shW * 0.5,
    shY + shH * 0.4,
    2,
    shX + shW * 0.5,
    shY + shH * 0.5,
    shW * 0.9
  );
  shGlow.addColorStop(0, 'rgba(253, 230, 138, 0.25)');
  shGlow.addColorStop(1, 'rgba(125, 211, 252, 0.08)');
  ctx.fillStyle = shGlow;
  ctx.fillRect(shX, shY, shW, shH);

  // Iron frame & glass mullions
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(shX, shY, shW, shH);
  ctx.beginPath();
  ctx.moveTo(shX + shW * 0.5, shY);
  ctx.lineTo(shX + shW * 0.5, shY + shH);
  ctx.stroke();

  // Wooden bench inside shelter & pillowy snow on shelter roof
  ctx.fillStyle = '#92400e';
  ctx.fillRect(shX + 4, shY + shH - 7, shW - 8, 2);
  paintSnowCap(ctx, shX - 3, shY - 1, shW + 6);

  // 5. Ornate Victorian Streetlamp Posts (Halos & Light Pools Drawn Dynamically)
  const lamps = [
    { x: Math.round(vanishX + 16), topY: Math.round(horizonY - h * 0.06), baseY: Math.round(horizonY + h * 0.03), scale: 0.45 },
    { x: Math.round(vanishX + w * 0.12), topY: Math.round(horizonY - h * 0.11), baseY: Math.round(horizonY + h * 0.09), scale: 0.7 },
    { x: lampBaseX, topY: Math.round(h * 0.31), baseY: lampBaseY, scale: 1.0 },
  ];

  for (const lamp of lamps) {
    const postW = Math.max(1, Math.round(2.5 * lamp.scale));
    // Fluted iron base & post
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(
      Math.round(lamp.x - postW * 1.4),
      Math.round(lamp.baseY - 4 * lamp.scale),
      Math.round(postW * 2.8 + 1),
      Math.round(4 * lamp.scale)
    );
    ctx.fillRect(Math.round(lamp.x - postW * 0.5), lamp.topY + 3, postW, lamp.baseY - lamp.topY);
    // Decorative crossbar
    ctx.fillRect(
      Math.round(lamp.x - 4 * lamp.scale),
      Math.round(lamp.topY + 5 * lamp.scale),
      Math.round(8 * lamp.scale + 1),
      1
    );
    // Lantern cap & snow tuft
    ctx.fillRect(
      Math.round(lamp.x - 4 * lamp.scale),
      Math.round(lamp.topY - 4 * lamp.scale),
      Math.round(8 * lamp.scale + 1),
      2
    );
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(
      Math.round(lamp.x - 3 * lamp.scale),
      Math.round(lamp.topY - 5 * lamp.scale),
      Math.round(6 * lamp.scale + 1),
      1
    );
  }

  // 6. Foreground Wrought-Iron Snow Railing (Bottom Right)
  const railStartX = Math.round(w * 0.62);
  const railStartY = Math.round(h * 0.87);
  ctx.fillStyle = '#090f1d';
  ctx.fillRect(railStartX, railStartY, w - railStartX, 3);
  ctx.fillRect(railStartX, railStartY + 12, w - railStartX, 2);
  for (let rx = railStartX + 4; rx < w; rx += 9) {
    ctx.fillRect(rx, railStartY - 2, 2, h - railStartY + 2);
  }
  paintSnowCap(ctx, railStartX, railStartY - 1, w - railStartX);

  return canvas;
}

export function drawCatSnowNightScene({
  ctx,
  w,
  h,
  timeSec,
  pointer,
}: SceneRenderContext): void {
  const key = `${w}x${h}`;
  if (!cachedBackdrop || cachedKey !== key) {
    cachedBackdrop = buildStaticCatSnowBackdrop(w, h);
    cachedKey = key;
  }

  // 1. Blit Cached Winter Street, Apartments & Streetlamp Posts
  ctx.drawImage(cachedBackdrop, 0, 0);

  const horizonY = Math.round(h * 0.56);
  const vanishX = Math.round(w * 0.42);
  const cursorX = pointer.x * w;
  const cursorY = pointer.y * h;

  // 2. Subtle Twinkling Winter Stars
  const starCount = w < 420 ? 45 : 80;
  for (let i = 0; i < starCount; i++) {
    const sx = Math.round(seededUnit(i * 3 + 101) * w);
    const sy = Math.round(seededUnit(i * 3 + 102) * (horizonY * 0.48));
    const pulse = Math.sin(timeSec * (1.8 + (i % 4) * 0.4) + i);
    if (pulse > 0.15) {
      ctx.fillStyle = pulse > 0.65 ? '#ffffff' : 'rgba(191, 219, 254, 0.65)';
      ctx.fillRect(sx, sy, 1, 1);
    }
  }

  // 3. Soft Curling Chimney Smoke Wisps Rising into the Night
  const smokeOriginX = Math.round(w * 0.31);
  const smokeOriginY = Math.round(horizonY - h * 0.29);
  for (let p = 0; p < 10; p++) {
    const age = ((timeSec * 0.28 + p * 0.1) % 1);
    const sx = smokeOriginX + Math.sin(timeSec * 1.2 + p * 1.4) * (3 + age * 9) + age * 10;
    const sy = smokeOriginY - age * (h * 0.16);
    const sr = 2 + age * 5;
    const alpha = (1 - age) * 0.22;
    ctx.fillStyle = `rgba(203, 213, 225, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Warm Breathing Golden Streetlamp Halos & Snow Light Pools
  const lamps = [
    { x: Math.round(vanishX + 16), topY: Math.round(horizonY - h * 0.06), baseY: Math.round(horizonY + h * 0.03), r: Math.min(w, h) * 0.065 },
    { x: Math.round(vanishX + w * 0.12), topY: Math.round(horizonY - h * 0.11), baseY: Math.round(horizonY + h * 0.09), r: Math.min(w, h) * 0.105 },
    { x: Math.round(w * 0.7), topY: Math.round(h * 0.31), baseY: Math.round(h * 0.74), r: Math.min(w, h) * 0.185 },
  ];

  for (let i = 0; i < lamps.length; i++) {
    const lamp = lamps[i];
    const warmth = 0.94 + 0.06 * Math.sin(timeSec * 2.4 + i * 1.9);
    const r = lamp.r * warmth;

    // Volumetric lantern halo
    const halo = ctx.createRadialGradient(lamp.x, lamp.topY, 2, lamp.x, lamp.topY, r);
    halo.addColorStop(0, 'rgba(254, 249, 195, 0.96)');
    halo.addColorStop(0.28, 'rgba(253, 224, 71, 0.46)');
    halo.addColorStop(0.65, 'rgba(245, 158, 11, 0.14)');
    halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.topY, r, 0, Math.PI * 2);
    ctx.fill();

    // Glowing lantern glass core
    const coreW = i === 2 ? 6 : i === 1 ? 4 : 3;
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(Math.round(lamp.x - coreW * 0.5), Math.round(lamp.topY - coreW * 0.5), coreW, coreW);

    // Warm golden pool cast onto the snow below
    const pool = ctx.createRadialGradient(
      lamp.x,
      lamp.baseY,
      2,
      lamp.x,
      lamp.baseY,
      r * 0.95
    );
    pool.addColorStop(0, 'rgba(253, 224, 71, 0.44)');
    pool.addColorStop(0.55, 'rgba(251, 191, 36, 0.16)');
    pool.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(lamp.x, lamp.baseY, r * 0.95, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Cozy Interactive Black Cat Sitting in the Foreground Streetlamp Pool
  const mainLamp = lamps[2];
  const catX = Math.round(mainLamp.x - Math.min(w, h) * 0.068);
  const catY = mainLamp.baseY - 1;
  const distToCat = Math.hypot(cursorX - catX, cursorY - (catY - 10));
  const isCurious = distToCat < w * 0.16;
  const breathe = Math.sin(timeSec * 2.2) * 0.45;

  // Soft shadow beneath cat
  ctx.fillStyle = 'rgba(9, 15, 29, 0.55)';
  ctx.beginPath();
  ctx.ellipse(catX, catY + 1, 7, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Curled swishing tail (wags faster when cursor is near)
  const tailSpeed = isCurious ? 4.4 : 2.1;
  const tailSwing = Math.sin(timeSec * tailSpeed) * 4.5;
  ctx.strokeStyle = '#070b14';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(catX - 3, catY - 2);
  ctx.quadraticCurveTo(
    catX - 10,
    catY - 3 + tailSwing * 0.4,
    catX - 12 + tailSwing * 0.3,
    catY - 9 + tailSwing
  );
  ctx.stroke();

  // Seated cat torso & shoulders
  ctx.fillStyle = '#070b14';
  ctx.beginPath();
  ctx.ellipse(catX, catY - 6 - breathe * 0.4, 5.2, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm rim highlight from streetlamp on right side of cat's fur
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(catX, catY - 6 - breathe * 0.4, 5.0, -0.7, 0.8);
  ctx.stroke();

  // Cat head & pointed ears
  const headY = Math.round(catY - 14 - breathe);
  ctx.fillStyle = '#070b14';
  ctx.beginPath();
  ctx.arc(catX, headY, 4.4, 0, Math.PI * 2);
  ctx.fill();

  // Left & right pointed ears (occasional cute ear flick)
  const earFlick = Math.sin(timeSec * 5.5) > 0.96 ? 1 : 0;
  ctx.beginPath();
  ctx.moveTo(catX - 4, headY - 2);
  ctx.lineTo(catX - 3.5, headY - 7 + earFlick);
  ctx.lineTo(catX - 0.5, headY - 3.5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(catX + 4, headY - 2);
  ctx.lineTo(catX + 3.5, headY - 7);
  ctx.lineTo(catX + 0.5, headY - 3.5);
  ctx.closePath();
  ctx.fill();

  // Glowing golden-amber eyes that track the user's cursor!
  const lookX = Math.max(-1, Math.min(1, (cursorX - catX) / (w * 0.25)));
  const lookY = Math.max(-0.6, Math.min(0.6, (cursorY - headY) / (h * 0.25)));
  const blink = Math.sin(timeSec * 0.9) > 0.985;
  if (!blink) {
    ctx.fillStyle = '#fde047';
    ctx.fillRect(Math.round(catX - 2 + lookX), Math.round(headY - 1 + lookY), 1.5, 1.5);
    ctx.fillRect(Math.round(catX + 1.5 + lookX), Math.round(headY - 1 + lookY), 1.5, 1.5);
  }

  // 6. Multi-Depth Falling Snowflakes + Interactive Cursor Breeze Swirl
  const wind = Math.sin(timeSec * 0.75) * 14 + (pointer.x - 0.5) * 28;
  const flakeCount = w < 420 ? 95 : 175;
  const swirlRadius = w * 0.11;

  for (let s = 0; s < flakeCount; s++) {
    const layer = s % 3; // 0 = far tiny, 1 = mid, 2 = foreground soft
    const speed = 14 + layer * 10 + (s % 5) * 2.5;
    const baseSx = seededUnit(s * 7 + 1) * w;
    const baseSy = seededUnit(s * 7 + 2) * h;

    let sx =
      (((baseSx + wind * (0.4 + layer * 0.35) + Math.sin(timeSec * 1.1 + s) * (4 + layer * 3)) % w) +
        w) %
      w;
    let sy = (baseSy + timeSec * speed) % h;

    // Swirl snowflakes gently when cursor moves through them
    const dist = Math.hypot(sx - cursorX, sy - cursorY);
    if (dist < swirlRadius) {
      const push = (1 - dist / swirlRadius) * (8 + layer * 5);
      const ang = Math.atan2(sy - cursorY, sx - cursorX) + 0.65;
      sx += Math.cos(ang) * push;
      sy += Math.sin(ang) * push;
    }

    if (layer === 2 && s % 3 === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
    } else {
      ctx.fillStyle = layer === 0 ? 'rgba(186, 230, 253, 0.45)' : 'rgba(241, 245, 249, 0.78)';
      ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
    }
  }
}