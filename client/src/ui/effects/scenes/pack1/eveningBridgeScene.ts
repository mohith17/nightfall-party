import { SceneRenderContext } from '../sceneTypes';

export function drawEveningBridgeScene({ ctx, w, h, timeSec, pointer }: SceneRenderContext): void {
  const horizonY = Math.round(h * 0.56);

  // 1. Bright Luminous Golden-Hour Sunset Sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#2e2466');
  skyGrad.addColorStop(0.36, '#7e22ce');
  skyGrad.addColorStop(0.68, '#f43f5e');
  skyGrad.addColorStop(0.88, '#fb923c');
  skyGrad.addColorStop(1, '#fef08a');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY);

  // Radiant Setting Sun Disc & Golden Corona
  const sunX = Math.round(w * 0.54 + (pointer.x - 0.5) * 10);
  const sunY = Math.round(horizonY - h * 0.16);
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 46);
  sunGlow.addColorStop(0, '#ffffff');
  sunGlow.addColorStop(0.28, '#fef08a');
  sunGlow.addColorStop(0.62, 'rgba(251, 146, 60, 0.55)');
  sunGlow.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // Warm Sunlit Sunset Clouds
  for (let c = 0; c < 5; c++) {
    const cx = ((timeSec * (1.8 + c * 0.35) + c * 68) % (w + 50)) - 25;
    const cy = Math.round(h * (0.11 + c * 0.075));
    ctx.fillStyle = 'rgba(254, 215, 170, 0.55)';
    ctx.fillRect(Math.round(cx), cy, 34, 3);
    ctx.fillStyle = 'rgba(255, 251, 235, 0.72)';
    ctx.fillRect(Math.round(cx + 6), cy - 2, 20, 2);
  }

  // Soaring Sunset Birds
  ctx.fillStyle = '#3b1847';
  for (let b = 0; b < 6; b++) {
    const bx = Math.round(((timeSec * 7 + b * 6) % (w + 24)) - 12);
    const by = Math.round(h * 0.2 + Math.abs(b - 2.5) * 2.5 + Math.sin(timeSec * 4.5 + b) * 1.4);
    ctx.fillRect(bx, by, 3, 1);
    ctx.fillRect(bx - 1, by - 1, 1, 1);
    ctx.fillRect(bx + 3, by - 1, 1, 1);
  }

  // 2. Vibrant City Skyline & Warm Lit Windows
  const bldgCount = Math.max(18, Math.floor(w / 11));
  for (let i = 0; i < bldgCount; i++) {
    const bx = Math.round((i / bldgCount) * w);
    const bw = Math.ceil(w / bldgCount) + 1;
    const bh = 14 + ((i * 47) % Math.max(18, Math.round(h * 0.26)));
    const by = horizonY - bh;

    ctx.fillStyle = i % 2 === 0 ? '#241942' : '#2e1f52';
    ctx.fillRect(bx, by, bw, bh);
    // Sunlit building edge highlight
    ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
    ctx.fillRect(bx, by, 1, bh);

    for (let wy = by + 3; wy < horizonY - 3; wy += 4) {
      for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) {
        const seed = (wx * 13 + wy * 7) % 9;
        if (seed < 5) {
          ctx.fillStyle = seed % 2 === 0 ? '#fef08a' : '#fdba74';
          ctx.fillRect(wx, wy, 1, 2);
        }
      }
    }
  }

  // 3. Illuminated Golden-Coral Suspension Bridge
  const tower1X = Math.round(w * 0.27);
  const tower2X = Math.round(w * 0.73);
  const towerTopY = Math.round(horizonY - h * 0.37);
  const deckY = Math.round(horizonY - h * 0.1);

  for (const tx of [tower1X, tower2X]) {
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(tx - 3, towerTopY, 7, horizonY - towerTopY);
    ctx.fillStyle = '#fdba74';
    ctx.fillRect(tx - 3, towerTopY, 2, horizonY - towerTopY);
    // Cross-braces & Tower Beacon
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(tx - 5, towerTopY + 8, 11, 2);
    ctx.fillRect(tx - 5, towerTopY + 20, 11, 2);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(tx - 1, towerTopY - 2, 3, 2);
  }

  // Sweeping Suspension Cables + String of Glowing Bridge Lights
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 2) {
    let cy = deckY - 3;
    if (x <= tower1X) {
      const t = x / Math.max(1, tower1X);
      cy = deckY - 3 - (deckY - 3 - towerTopY) * (t * t);
    } else if (x <= tower2X) {
      const mid = (tower1X + tower2X) * 0.5;
      const half = Math.max(1, (tower2X - tower1X) * 0.5);
      const u = (x - mid) / half;
      cy = deckY - 4 - (deckY - 4 - towerTopY) * (u * u);
    } else {
      const t = 1 - (x - tower2X) / Math.max(1, w - tower2X);
      cy = deckY - 3 - (deckY - 3 - towerTopY) * (t * t);
    }
    if (x === 0) ctx.moveTo(x, cy);
    else ctx.lineTo(x, cy);

    if (x % 6 === 0 && cy < deckY - 3) {
      ctx.fillStyle = 'rgba(253, 186, 116, 0.55)';
      ctx.fillRect(x, Math.round(cy), 1, Math.round(deckY - cy));
      // Glowing pearl bulbs along main cable
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(x, Math.round(cy) - 1, 1, 1);
    }
  }
  ctx.stroke();

  // Bridge Roadway & Gliding Headlights
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, deckY, w, 4);
  ctx.fillStyle = '#fdba74';
  ctx.fillRect(0, deckY, w, 1);
  for (let c = 0; c < 20; c++) {
    const dir = c % 2 === 0 ? 1 : -1;
    const cx = Math.round((((timeSec * (15 + (c % 4) * 4) * dir + c * 29) % w) + w) % w);
    ctx.fillStyle = dir === 1 ? '#fef9c3' : '#fda4af';
    ctx.fillRect(cx, deckY + 1, 3, 1);
  }

  // 4. Shimmering Sunset Bay Water
  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  waterGrad.addColorStop(0, '#58287f');
  waterGrad.addColorStop(0.45, '#311b5e');
  waterGrad.addColorStop(1, '#1b123d');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  for (let wy = horizonY + 1; wy < h; wy++) {
    const depth = (wy - horizonY) / Math.max(1, h - horizonY);
    const ripple = Math.sin(timeSec * 3.0 + wy * 0.65) * (2.5 + depth * 6);

    // Bright Golden Sun Reflection Path
    ctx.fillStyle = 'rgba(254, 240, 138, 0.52)';
    ctx.fillRect(Math.round(sunX + ripple - 7), wy, Math.round(14 + depth * 18), 1);

    // Warm Orange Bridge Tower Reflections
    ctx.fillStyle = 'rgba(251, 146, 60, 0.36)';
    ctx.fillRect(Math.round(tower1X + ripple * 0.7 - 3), wy, 6, 1);
    ctx.fillRect(Math.round(tower2X - ripple * 0.7 - 3), wy, 6, 1);

    // Soft Lavender Wave Glints
    if (wy % 3 === 0) {
      ctx.fillStyle = 'rgba(216, 180, 254, 0.22)';
      const lx = Math.round(((wy * 47 + timeSec * 12) % Math.max(10, w - 20)));
      ctx.fillRect(lx, wy, 12, 1);
    }
  }

  // Lit Evening Ferry Boat & Golden Wake
  const boatX = Math.round(((timeSec * 6.5 + 30) % (w + 30)) - 15);
  const boatY = Math.round(horizonY + (h - horizonY) * 0.44);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(boatX, boatY, 6, 2);
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(boatX + 1, boatY - 1, 3, 1);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.42)';
  ctx.fillRect(Math.max(0, boatX - 16), boatY + 2, 14, 1);
}