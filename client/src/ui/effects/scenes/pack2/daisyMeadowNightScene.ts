import { SceneRenderContext } from '../sceneTypes';

export function drawDaisyMeadowNightScene({
  ctx,
  w,
  h,
  timeSec,
  pointer,
}: SceneRenderContext): void {
  const horizonY = Math.round(h * 0.44);
  const gust = Math.sin(timeSec * 1.5) * 1.4 + (pointer.x - 0.5) * 3.2;

  // 1. Deep Cobalt-Sapphire Starry Night Sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#060c21');
  skyGrad.addColorStop(0.55, '#132759');
  skyGrad.addColorStop(1, '#24458a');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY);

  // Twinkling Night Stars
  for (let i = 0; i < 110; i++) {
    const sx = (i * 47 + 13) % w;
    const sy = (i * 29 + 7) % Math.max(8, horizonY - 4);
    const pulse = Math.sin(timeSec * (1.8 + (i % 4)) + i) > 0.1;
    ctx.fillStyle = pulse ? '#ffffff' : 'rgba(191, 219, 254, 0.45)';
    ctx.fillRect(sx, sy, 1, 1);
  }

  // Radiant Full Moon & Silver Cloud Halo
  const moonX = Math.round(w * 0.54);
  const moonY = Math.round(h * 0.18);
  const moonHalo = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 42);
  moonHalo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  moonHalo.addColorStop(0.24, 'rgba(219, 234, 254, 0.65)');
  moonHalo.addColorStop(0.6, 'rgba(96, 165, 250, 0.22)');
  moonHalo.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = moonHalo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 7, 0, Math.PI * 2);
  ctx.fill();

  // Soft Drifting Moonlit Night Clouds
  for (let c = 0; c < 5; c++) {
    const cx = ((timeSec * (1.5 + c * 0.3) + c * 62) % (w + 48)) - 24;
    const cy = Math.round(h * (0.1 + c * 0.065));
    ctx.fillStyle = 'rgba(147, 197, 253, 0.24)';
    ctx.fillRect(Math.round(cx), cy, 32, 3);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.32)';
    ctx.fillRect(Math.round(cx + 6), cy - 2, 18, 2);
  }

  // Distant Dark Tree Treeline Along Horizon
  ctx.fillStyle = '#091526';
  for (let tx = 0; tx < w; tx += 4) {
    const th = 3 + ((tx * 19) % 6);
    ctx.fillRect(tx, horizonY - th, 4, th + 1);
  }

  // 2. Moonlit Emerald-Teal Meadow Base
  const fieldGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  fieldGrad.addColorStop(0, '#0d2624');
  fieldGrad.addColorStop(0.45, '#133b32');
  fieldGrad.addColorStop(1, '#1b4d3e');
  ctx.fillStyle = fieldGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Swaying Tall Grass Blades in Perspective
  const grassColors = ['#0f2e28', '#164e3f', '#1e6650', '#2d8a68'];
  const bladeStep = w < 180 ? 3 : 2;
  for (let gx = 0; gx < w; gx += bladeStep) {
    for (let gy = horizonY + 2; gy < h; gy += 6) {
      const depth = (gy - horizonY) / Math.max(1, h - horizonY);
      const bladeH = Math.max(2, Math.round(2 + depth * 7));
      const sway = Math.round(Math.sin(timeSec * 2.3 + gx * 0.14 + gy * 0.08) * (1 + depth * 2) + gust * depth);
      ctx.fillStyle = grassColors[(gx + gy) % grassColors.length];
      ctx.fillRect(gx, gy - bladeH, 1, bladeH);
      ctx.fillRect(gx + Math.sign(sway), gy - bladeH, 1, Math.max(1, Math.floor(bladeH * 0.5)));
    }
  }

  // 3. Scattered White Daisies with Golden Centers (Perspective Scaled)
  const daisyCount = w < 180 ? 34 : 58;
  for (let d = 0; d < daisyCount; d++) {
    const nx = ((d * 67 + 19) % 96) / 100 + 0.02;
    const ny = Math.pow(((d * 41 + 11) % 100) / 100, 0.85);
    const dx = Math.round(nx * w);
    const dy = Math.round(horizonY + 4 + ny * (h - horizonY - 8));
    const swayX = Math.round(Math.sin(timeSec * 2.1 + d * 1.3) * (1 + ny * 2.5) + gust * ny);

    // Green Daisy Stem
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(dx, dy, 1, Math.round(3 + ny * 6));

    const fx = dx + swayX;
    const fy = dy;

    if (ny > 0.58) {
      // Foreground Large Detailed Daisy
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(fx - 3, fy - 1, 7, 3);
      ctx.fillRect(fx - 1, fy - 3, 3, 7);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(fx - 2, fy - 2, 5, 5);
      // Warm Golden Center
      ctx.fillStyle = '#facc15';
      ctx.fillRect(fx - 1, fy - 1, 3, 3);
    } else if (ny > 0.25) {
      // Midground Daisy
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(fx - 2, fy, 5, 1);
      ctx.fillRect(fx, fy - 2, 1, 5);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(fx, fy, 1, 1);
    } else {
      // Distant Horizon Daisy Speck
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(fx, fy, 2, 1);
    }
  }

  // 4. Glowing Yellow-Green Fireflies Drifting Across the Meadow
  for (let f = 0; f < 24; f++) {
    const fx = Math.round(
      (((f * 53 + Math.sin(timeSec * 0.9 + f * 1.7) * 16 + (pointer.x - 0.5) * 14) % w) + w) % w
    );
    const fy = Math.round(
      horizonY + 3 + ((f * 19 + Math.cos(timeSec * 1.2 + f) * 7) % Math.max(10, h - horizonY - 5))
    );
    const lit = Math.sin(timeSec * 3.6 + f * 2.1) > -0.15;
    if (lit) {
      ctx.fillStyle = 'rgba(190, 242, 100, 0.32)';
      ctx.fillRect(fx - 1, fy - 1, 3, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(fx, fy, 1, 1);
    }
  }
}