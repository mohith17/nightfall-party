import { SceneRenderContext } from '../sceneTypes';

export function drawNightPierScene({ ctx, w, h, timeSec, pointer }: SceneRenderContext): void {
  const horizonY = Math.round(h * 0.45);
  const vanishX = Math.round(w * 0.48 + (pointer.x - 0.5) * 10);

  // 1. Vibrant Starry Midnight-Sapphire Sky & Milky Way
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#070b1e');
  skyGrad.addColorStop(0.55, '#13204a');
  skyGrad.addColorStop(1, '#1e356b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY);

  // Luminous Indigo-Violet Milky Way Band
  ctx.save();
  ctx.translate(w * 0.5, horizonY * 0.45);
  ctx.rotate(-0.36);
  const nebula = ctx.createLinearGradient(0, -18, 0, 18);
  nebula.addColorStop(0, 'rgba(99, 102, 241, 0)');
  nebula.addColorStop(0.5, 'rgba(165, 180, 252, 0.32)');
  nebula.addColorStop(1, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = nebula;
  ctx.fillRect(-w, -18, w * 2, 36);
  ctx.restore();

  // Glowing Crescent Moon
  const moonX = Math.round(w * 0.16);
  const moonY = Math.round(h * 0.13);
  const moonHalo = ctx.createRadialGradient(moonX, moonY, 2, moonX, moonY, 22);
  moonHalo.addColorStop(0, 'rgba(224, 231, 255, 0.55)');
  moonHalo.addColorStop(1, 'rgba(129, 140, 248, 0)');
  ctx.fillStyle = moonHalo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#eef2ff';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b122b';
  ctx.beginPath();
  ctx.arc(moonX + 3, moonY - 2, 6, 0, Math.PI * 2);
  ctx.fill();

  // Sparkling Stars & Cross-Glint Gems
  for (let i = 0; i < 140; i++) {
    const sx = (i * 53 + 11) % w;
    const sy = (i * 29 + 5) % Math.max(10, horizonY - 2);
    const pulse = Math.sin(timeSec * (2.0 + (i % 4)) + i);
    ctx.fillStyle = pulse > 0.2 ? '#ffffff' : 'rgba(165, 180, 252, 0.55)';
    ctx.fillRect(sx, sy, 1, 1);
    if (i % 19 === 0 && pulse > 0.5) {
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(sx - 1, sy, 3, 1);
      ctx.fillRect(sx, sy - 1, 1, 3);
    }
  }

  // Frequent Shooting Stars
  const shootCycle = timeSec % 4.5;
  if (shootCycle < 0.85) {
    const stX = Math.round(w * 0.82 - shootCycle * 75);
    const stY = Math.round(h * 0.07 + shootCycle * 32);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(stX, stY, 4, 1);
    ctx.fillStyle = 'rgba(199, 210, 254, 0.55)';
    ctx.fillRect(stX + 4, stY - 1, 9, 1);
  }

  // 2. Distant Harbor Boardwalk & Glowing Spinning Ferris Wheel (Left Horizon)
  const wheelX = Math.round(w * 0.26);
  const wheelY = Math.round(horizonY - 14);
  const wheelR = 11;
  ctx.strokeStyle = 'rgba(165, 180, 252, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(wheelX, wheelY, wheelR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(wheelX - 1, wheelY, 2, horizonY - wheelY);

  const cabinColors = ['#fb7185', '#fde047', '#38bdf8', '#4ade80'];
  for (let c = 0; c < 8; c++) {
    const ang = timeSec * 0.45 + (c * Math.PI) / 4;
    const cx = Math.round(wheelX + Math.cos(ang) * wheelR);
    const cy = Math.round(wheelY + Math.sin(ang) * wheelR);
    ctx.fillStyle = cabinColors[c % cabinColors.length];
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
  }

  // 3. Bioluminescent Harbor Water & Bobbing Lantern Boat
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  seaGrad.addColorStop(0, '#102048');
  seaGrad.addColorStop(1, '#081026');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Shimmering Cyan & Indigo Sea Ripples
  for (let wy = horizonY + 2; wy < h; wy += 2) {
    const waveX = Math.sin(timeSec * 2.4 + wy * 0.6) * 8;
    ctx.fillStyle = wy % 4 === 0 ? 'rgba(56, 189, 248, 0.34)' : 'rgba(129, 140, 248, 0.26)';
    ctx.fillRect(Math.round(w * 0.14 + waveX), wy, 10, 1);
    ctx.fillRect(Math.round(w * 0.84 - waveX), wy, 10, 1);
  }

  // Cozy Harbor Boat with Swinging Warm Lantern (Left Bay)
  const boatX = Math.round(w * 0.16 + Math.sin(timeSec * 0.7) * 8);
  const boatY = Math.round(horizonY + (h - horizonY) * 0.34 + Math.sin(timeSec * 2.2) * 1.2);
  ctx.fillStyle = '#334155';
  ctx.fillRect(boatX - 6, boatY, 13, 3);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(boatX, boatY - 3, 2, 2);
  ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
  ctx.fillRect(boatX - 4, boatY + 4, 9, 1);

  // 4. Perspective Cobblestone Pier & Festive String Lights
  const pierTopHalf = 10;
  const pierBotHalf = Math.round(w * 0.43);
  ctx.fillStyle = '#161e33';
  ctx.beginPath();
  ctx.moveTo(vanishX - pierTopHalf, horizonY);
  ctx.lineTo(vanishX + pierTopHalf, horizonY);
  ctx.lineTo(vanishX + pierBotHalf, h);
  ctx.lineTo(vanishX - pierBotHalf, h);
  ctx.closePath();
  ctx.fill();

  const lampX = Math.round(vanishX + w * 0.15);
  const lampTopY = Math.round(horizonY - h * 0.16);
  const lampBaseY = Math.round(horizonY + (h - horizonY) * 0.28);

  // Wet Cobblestones & Colorful Light Reflections
  for (let py = horizonY + 1; py < h; py++) {
    const depth = (py - horizonY) / Math.max(1, h - horizonY);
    const halfSpan = Math.round(pierTopHalf + (pierBotHalf - pierTopHalf) * depth);
    const stoneStep = Math.max(2, Math.round(2 + depth * 6));

    for (let px = vanishX - halfSpan; px < vanishX + halfSpan; px += stoneStep) {
      const hash = (px * 17 + py * 31) % 13;
      const distToLamp = Math.hypot(px - lampX, py - lampBaseY);
      const warmPool = Math.max(0, 1 - distToLamp / (w * 0.26));

      if (warmPool > 0.16 && hash < 7) {
        ctx.fillStyle = `rgba(253, 224, 71, ${(warmPool * 0.62).toFixed(2)})`;
      } else if (hash === 2) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
      } else if (hash === 5) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.26)';
      } else {
        ctx.fillStyle = hash % 2 === 0 ? '#1e2942' : '#131b2e';
      }
      ctx.fillRect(px, py, Math.max(1, stoneStep - 1), 1);
    }
  }

  // Draped Festival String Lights along the Left Pier Bollards
  const festColors = ['#fde047', '#fb7185', '#38bdf8', '#4ade80'];
  for (let p = 0; p < 4; p++) {
    const t0 = p / 4;
    const t1 = (p + 1) / 4;
    const x0 = vanishX - (pierTopHalf + (pierBotHalf - pierTopHalf) * t0) + 2;
    const y0 = horizonY + (h - horizonY) * t0 - 6;
    const x1 = vanishX - (pierTopHalf + (pierBotHalf - pierTopHalf) * t1) + 2;
    const y1 = horizonY + (h - horizonY) * t1 - 6;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(Math.round(x1), Math.round(y1), 2, 7);

    for (let b = 1; b <= 4; b++) {
      const u = b / 5;
      const bx = Math.round(x0 + (x1 - x0) * u);
      const by = Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 3);
      ctx.fillStyle = festColors[(b + p + Math.floor(timeSec * 2)) % festColors.length];
      ctx.fillRect(bx, by, 2, 2);
    }
  }

  // 5. Victorian Streetlamp & Warm Golden Halo
  const halo = ctx.createRadialGradient(lampX, lampTopY, 2, lampX, lampTopY, 30);
  halo.addColorStop(0, 'rgba(254, 249, 195, 0.96)');
  halo.addColorStop(0.35, 'rgba(251, 191, 36, 0.42)');
  halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(lampX, lampTopY, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(lampX, lampTopY + 3, 2, lampBaseY - lampTopY);
  ctx.fillRect(lampX - 2, lampBaseY - 2, 6, 3);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(lampX - 2, lampTopY - 2, 6, 5);

  // 6. Gentle Night Drizzle & Dancing Golden-Mint Fireflies
  ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
  for (let r = 0; r < 75; r++) {
    const rx = Math.round((((r * 41 - timeSec * 16) % w) + w) % w);
    const ry = Math.round((r * 27 + timeSec * 52) % h);
    ctx.fillRect(rx, ry, 1, 3);
  }

  for (let f = 0; f < 22; f++) {
    const fx = Math.round(
      vanishX +
        Math.sin(timeSec * 1.1 + f * 1.9) * (w * 0.36) +
        (pointer.x - 0.5) * 18
    );
    const fy = Math.round(
      horizonY + 4 + ((f * 21 + Math.cos(timeSec * 1.3 + f) * 8) % Math.max(12, h - horizonY - 6))
    );
    const glow = Math.sin(timeSec * 4 + f) > -0.2;
    ctx.fillStyle = glow ? (f % 2 === 0 ? '#fde047' : '#6ee7b7') : '#a5b4fc';
    ctx.fillRect(fx, fy, glow ? 2 : 1, glow ? 2 : 1);
  }
}