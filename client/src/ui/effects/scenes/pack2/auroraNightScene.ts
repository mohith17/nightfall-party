import { SceneRenderContext } from '../sceneTypes';

export function drawAuroraNightScene({
  ctx,
  w,
  h,
  timeSec,
  pointer,
}: SceneRenderContext): void {
  const horizonY = Math.round(h * 0.54);
  const windShift = (pointer.x - 0.5) * 16;

  // 1. Deep Arctic Starry Night Sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#040712');
  skyGrad.addColorStop(0.6, '#081426');
  skyGrad.addColorStop(1, '#0e243d');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY);

  // Crisp Arctic Stars
  for (let i = 0; i < 120; i++) {
    const sx = (i * 59 + 17) % w;
    const sy = (i * 31 + 5) % Math.max(8, horizonY - 6);
    const twinkle = Math.sin(timeSec * (1.6 + (i % 4)) + i) > 0.15;
    ctx.fillStyle = twinkle ? '#ffffff' : 'rgba(186, 230, 253, 0.45)';
    ctx.fillRect(sx, sy, 1, 1);
  }

  // 2. Dancing Northern Lights (Aurora Borealis) Ribbons
  const ribbons = [
    { baseY: h * 0.24, amp: 14, freq: 0.024, speed: 1.1, height: 26, c1: 'rgba(52, 211, 153, 0.55)', c2: 'rgba(168, 85, 247, 0.22)' },
    { baseY: h * 0.16, amp: 11, freq: 0.031, speed: -0.85, height: 22, c1: 'rgba(34, 211, 238, 0.48)', c2: 'rgba(232, 121, 249, 0.2)' },
    { baseY: h * 0.31, amp: 9, freq: 0.019, speed: 0.7, height: 18, c1: 'rgba(110, 231, 183, 0.42)', c2: 'rgba(56, 189, 248, 0.18)' },
  ];

  for (const rib of ribbons) {
    for (let x = 0; x < w; x += 2) {
      const wave =
        Math.sin(x * rib.freq + timeSec * rib.speed) * rib.amp +
        Math.cos(x * rib.freq * 1.8 - timeSec * 0.6) * (rib.amp * 0.45);
      const topY = Math.max(2, Math.round(rib.baseY + wave));
      const rayH = Math.round(rib.height * (0.7 + 0.3 * Math.sin(x * 0.09 + timeSec * 2.2)));

      const rayGrad = ctx.createLinearGradient(0, topY + rayH, 0, topY);
      rayGrad.addColorStop(0, rib.c1);
      rayGrad.addColorStop(0.65, rib.c2);
      rayGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = rayGrad;
      ctx.fillRect(Math.round(x + windShift * 0.3), topY, 2, rayH);
    }
  }

  // 3. Snow-Dusted Pine Forest Treeline Along Horizon
  for (let tx = 0; tx < w; tx += 3) {
    const treeH = 6 + ((tx * 23) % 11);
    ctx.fillStyle = '#07111e';
    ctx.beginPath();
    ctx.moveTo(tx, horizonY);
    ctx.lineTo(tx + 2, horizonY - treeH);
    ctx.lineTo(tx + 4, horizonY);
    ctx.closePath();
    ctx.fill();

    // Frost Tip on Pine Trees
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.fillRect(tx + 1, horizonY - treeH + 1, 2, 1);
  }

  // 4. Frozen Arctic Lake Ice & Aurora Reflections
  const iceGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  iceGrad.addColorStop(0, '#0c233b');
  iceGrad.addColorStop(0.5, '#133454');
  iceGrad.addColorStop(1, '#1b456b');
  ctx.fillStyle = iceGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Shimmering Emerald & Cyan Aurora Reflections Across the Ice
  for (let iy = horizonY + 2; iy < h; iy += 2) {
    const depth = (iy - horizonY) / Math.max(1, h - horizonY);
    const shift = Math.sin(timeSec * 1.4 + iy * 0.4) * (6 + depth * 12);
    ctx.fillStyle = iy % 4 === 0 ? 'rgba(52, 211, 153, 0.28)' : 'rgba(34, 211, 238, 0.22)';
    ctx.fillRect(Math.round(w * 0.22 + shift), iy, Math.round(w * 0.56), 1);
  }

  // Glowing Ice Fracture Cracks & Snow Drifts
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.38)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(Math.round(w * 0.12), h);
  ctx.lineTo(Math.round(w * 0.34), Math.round(horizonY + (h - horizonY) * 0.55));
  ctx.lineTo(Math.round(w * 0.58), Math.round(horizonY + (h - horizonY) * 0.32));
  ctx.lineTo(Math.round(w * 0.86), h);
  ctx.stroke();

  // Snow Patches on Foreground Ice
  ctx.fillStyle = 'rgba(224, 242, 254, 0.26)';
  ctx.fillRect(0, Math.round(h * 0.86), Math.round(w * 0.26), Math.round(h * 0.14));
  ctx.fillRect(Math.round(w * 0.72), Math.round(h * 0.88), Math.round(w * 0.28), Math.round(h * 0.12));
}