import { SceneRenderContext } from '../sceneTypes';

export function drawCatSnowNightScene({
  ctx,
  w,
  h,
  timeSec,
  pointer,
}: SceneRenderContext): void {
  const horizonY = Math.round(h * 0.56);
  const vanishX = Math.round(w * 0.44 + (pointer.x - 0.5) * 8);

  // 1. Deep Winter Night Sky & Snow-Capped City Buildings
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#070d1f');
  skyGrad.addColorStop(1, '#152547');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY);

  // Background Winter Apartment Blocks & Warm Lit Windows
  const bldgCount = Math.max(10, Math.floor(w / 18));
  for (let i = 0; i < bldgCount; i++) {
    const bx = Math.round((i / bldgCount) * w);
    const bw = Math.ceil(w / bldgCount) + 1;
    const bh = 18 + ((i * 43) % Math.max(20, Math.round(h * 0.34)));
    const by = horizonY - bh;

    ctx.fillStyle = i % 2 === 0 ? '#111d38' : '#17274a';
    ctx.fillRect(bx, by, bw, bh);
    // Snow Cap on Roof
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(bx, by, bw, 2);

    // Warm Amber Apartment Windows
    for (let wy = by + 5; wy < horizonY - 5; wy += 6) {
      for (let wx = bx + 3; wx < bx + bw - 3; wx += 5) {
        const seed = (wx * 11 + wy * 7) % 13;
        if (seed < 4) {
          ctx.fillStyle = seed === 0 ? '#fbbf24' : '#fde68a';
          ctx.fillRect(wx, wy, 2, 3);
        }
      }
    }
  }

  // 2. Snow-Blanketed Sidewalk & Street Receding in Perspective
  const snowGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  snowGrad.addColorStop(0, '#1e325c');
  snowGrad.addColorStop(0.5, '#334e80');
  snowGrad.addColorStop(1, '#4d6ea6');
  ctx.fillStyle = snowGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Curb Line & Footprints Leading to Shelter
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(vanishX - 4, horizonY);
  ctx.lineTo(Math.round(w * 0.12), h);
  ctx.moveTo(vanishX + 8, horizonY);
  ctx.lineTo(Math.round(w * 0.78), h);
  ctx.stroke();

  // 3. Glass Bus Shelter on Left Sidewalk
  const shX = Math.round(w * 0.24);
  const shY = Math.round(horizonY - h * 0.04);
  const shW = 24;
  const shH = 22;
  ctx.fillStyle = 'rgba(125, 211, 252, 0.22)';
  ctx.fillRect(shX, shY, shW, shH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(shX, shY, shW, shH);
  // Snow-Dusted Shelter Roof & Bench
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(shX - 2, shY - 2, shW + 4, 2);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(shX + 4, shY + shH - 5, shW - 8, 2);

  // 4. Receding Row of Warm Victorian Streetlamps
  const lamps = [
    { x: Math.round(vanishX + 12), topY: Math.round(horizonY - 12), baseY: Math.round(horizonY + 6), r: 14 },
    { x: Math.round(vanishX + w * 0.11), topY: Math.round(horizonY - 20), baseY: Math.round(horizonY + 18), r: 22 },
    { x: Math.round(w * 0.7), topY: Math.round(h * 0.32), baseY: Math.round(h * 0.72), r: 38 },
  ];

  for (const lamp of lamps) {
    const glow = ctx.createRadialGradient(lamp.x, lamp.topY, 2, lamp.x, lamp.topY, lamp.r);
    glow.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
    glow.addColorStop(0.32, 'rgba(251, 191, 36, 0.42)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.topY, lamp.r, 0, Math.PI * 2);
    ctx.fill();

    // Warm Golden Light Pool on the Snow Below
    const pool = ctx.createRadialGradient(lamp.x, lamp.baseY, 2, lamp.x, lamp.baseY, lamp.r * 0.85);
    pool.addColorStop(0, 'rgba(253, 224, 71, 0.48)');
    pool.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(lamp.x, lamp.baseY, lamp.r * 0.85, lamp.r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lamp Post & Lantern Head
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(lamp.x, lamp.topY + 2, 2, lamp.baseY - lamp.topY);
    ctx.fillRect(lamp.x - 2, lamp.baseY - 2, 6, 3);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(lamp.x - 2, lamp.topY - 2, 6, 4);
  }

  // 5. Cute Black Cat Sitting Beside Foreground Streetlamp
  const mainLamp = lamps[2];
  const catX = mainLamp.x - 14;
  const catY = mainLamp.baseY - 1;
  ctx.fillStyle = '#090d16';
  // Body & Head
  ctx.fillRect(catX - 2, catY - 6, 5, 6);
  ctx.fillRect(catX - 2, catY - 10, 5, 4);
  // Pointed Ears
  ctx.fillRect(catX - 2, catY - 12, 1, 2);
  ctx.fillRect(catX + 2, catY - 12, 1, 2);
  // Glowing Amber Eyes
  ctx.fillStyle = '#fde047';
  ctx.fillRect(catX, catY - 9, 1, 1);
  ctx.fillRect(catX + 2, catY - 9, 1, 1);
  // Gently Swishing Tail
  const tailWag = Math.round(Math.sin(timeSec * 2.4) * 2);
  ctx.fillStyle = '#090d16';
  ctx.fillRect(catX - 5, catY - 2, 3, 1);
  ctx.fillRect(catX - 6, catY - 4 + tailWag, 2, 2);

  // Foreground Wrought-Iron Snow Railing (Bottom Right)
  ctx.fillStyle = '#0f172a';
  const railStartX = Math.round(w * 0.62);
  const railStartY = Math.round(h * 0.88);
  ctx.fillRect(railStartX, railStartY, w - railStartX, 2);
  for (let rx = railStartX; rx < w; rx += 6) {
    ctx.fillRect(rx, railStartY, 1, h - railStartY);
  }

  // 6. Soft Falling Snowflakes
  for (let s = 0; s < 95; s++) {
    const sx = Math.round(
      (((s * 43 + Math.sin(timeSec * 1.1 + s) * 8 + (pointer.x - 0.5) * 16) % w) + w) % w
    );
    const sy = Math.round((s * 29 + timeSec * (14 + (s % 4) * 4)) % h);
    ctx.fillStyle = s % 3 === 0 ? '#ffffff' : 'rgba(226, 232, 240, 0.72)';
    ctx.fillRect(sx, sy, s % 7 === 0 ? 2 : 1, s % 7 === 0 ? 2 : 1);
  }
}