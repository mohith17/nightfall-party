import { SceneRenderContext } from '../sceneTypes';

export function drawLakesideSwingMorningScene({
  ctx,
  w,
  h,
  timeSec,
  pointer,
}: SceneRenderContext): void {
  const horizonY = Math.round(h * 0.56);
  const shoreY = Math.round(h * 0.62);
  const wind = Math.sin(timeSec * 1.35) * 0.8 + (pointer.x - 0.5) * 2.4;

  // 1. Warm Sunlit Morning Sky & Distant Forest Bank
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#fef9c3');
  skyGrad.addColorStop(0.45, '#bae6fd');
  skyGrad.addColorStop(1, '#dcfce7');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY);

  // Soft Sun Glow in Upper Left Canopy
  const sunGlow = ctx.createRadialGradient(w * 0.24, h * 0.14, 4, w * 0.24, h * 0.14, w * 0.34);
  sunGlow.addColorStop(0, 'rgba(255, 253, 230, 0.95)');
  sunGlow.addColorStop(0.45, 'rgba(254, 240, 138, 0.45)');
  sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, horizonY);

  // Distant Lush Green Far Shore
  ctx.fillStyle = '#3f7d58';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= w; x += 6) {
    const hill = Math.sin(x * 0.045) * 3 + Math.cos(x * 0.11) * 2;
    ctx.lineTo(x, horizonY - 5 - hill);
  }
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fill();

  // 2. Sparkling Emerald-Turquoise Lake Water
  const lakeGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  lakeGrad.addColorStop(0, '#2dd4bf');
  lakeGrad.addColorStop(0.42, '#0d9488');
  lakeGrad.addColorStop(1, '#115e59');
  ctx.fillStyle = lakeGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Sunlit Water Shimmer & Leaf Reflections
  for (let wy = horizonY + 2; wy < h; wy += 2) {
    const depth = (wy - horizonY) / Math.max(1, h - horizonY);
    const wave = Math.sin(timeSec * 2.2 + wy * 0.6) * (3 + depth * 6);
    ctx.fillStyle = 'rgba(254, 249, 195, 0.36)';
    ctx.fillRect(Math.round(w * 0.46 + wave), wy, Math.round(14 + depth * 22), 1);

    if (wy % 4 === 0) {
      ctx.fillStyle = 'rgba(153, 246, 228, 0.28)';
      const rx = Math.round(((wy * 43 + timeSec * 10) % Math.max(12, w - 16)));
      ctx.fillRect(rx, wy, 10, 1);
    }
  }

  // Leaping Golden Fish & Concentric Water Splash Rings
  const jumpCycle = timeSec % 4.2;
  const splashX = Math.round(w * 0.68);
  const splashY = Math.round(horizonY + (h - horizonY) * 0.48);
  if (jumpCycle < 1.15) {
    const p = jumpCycle / 1.15;
    const fx = Math.round(splashX - 10 + p * 20);
    const fy = Math.round(splashY - Math.sin(p * Math.PI) * 18);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(fx, fy, 3, 2);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(fx + 1, fy, 1, 1);
  }
  if (jumpCycle > 0.95 && jumpCycle < 2.6) {
    const rp = (jumpCycle - 0.95) / 1.65;
    ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - rp) * 0.7})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(splashX + 10, splashY + 1, 4 + rp * 16, 1.5 + rp * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Foreground Mossy Grass Bank (Bottom Left Corner)
  ctx.fillStyle = '#166534';
  ctx.beginPath();
  ctx.moveTo(0, shoreY);
  ctx.quadraticCurveTo(w * 0.22, shoreY + 4, w * 0.34, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // 3. Gnarled Weeping Willow Trunk & Sweeping Overhead Branch
  const trunkX = Math.round(w * 0.14);
  ctx.fillStyle = '#4a3222';
  ctx.beginPath();
  ctx.moveTo(trunkX - 9, h);
  ctx.quadraticCurveTo(trunkX - 5, h * 0.45, trunkX - 12, 0);
  ctx.lineTo(trunkX + 14, 0);
  ctx.quadraticCurveTo(trunkX + 8, h * 0.42, trunkX + 11, h);
  ctx.closePath();
  ctx.fill();

  // Warm Sunlight Highlight on Right Bark Edge
  ctx.fillStyle = '#7c583c';
  ctx.fillRect(trunkX + 6, 0, 3, Math.round(h * 0.75));

  // Main Overhead Limb Reaching Across the Lake
  ctx.strokeStyle = '#4a3222';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(trunkX + 4, Math.round(h * 0.14));
  ctx.quadraticCurveTo(w * 0.42, Math.round(h * 0.06), w * 0.74, Math.round(h * 0.12));
  ctx.stroke();

  // 4. Wooden Rope Swing Gently Swaying in the Breeze
  const pivotX = Math.round(w * 0.52);
  const pivotY = Math.round(h * 0.08);
  const swingAngle = Math.sin(timeSec * 1.45) * 0.11 + (pointer.x - 0.5) * 0.14;
  const ropeLen = Math.round(h * 0.56);
  const seatX = Math.round(pivotX + Math.sin(swingAngle) * ropeLen);
  const seatY = Math.round(pivotY + Math.cos(swingAngle) * ropeLen);

  ctx.strokeStyle = '#d6c5ae';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pivotX - 5, pivotY);
  ctx.lineTo(seatX - 5, seatY);
  ctx.moveTo(pivotX + 5, pivotY);
  ctx.lineTo(seatX + 5, seatY);
  ctx.stroke();

  // Wooden Plank Seat
  ctx.fillStyle = '#92400e';
  ctx.fillRect(seatX - 7, seatY, 15, 2);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(seatX - 7, seatY, 15, 1);

  // 5. Lush Swaying Weeping Willow Vine Fronds
  const leafPalette = ['#15803d', '#22c55e', '#4ade80', '#bef264'];
  for (let vx = 4; vx < w * 0.86; vx += 4) {
    const distFromCenter = Math.abs(vx - pivotX);
    // Keep a cozy framing window around the swing seat
    const maxLen =
      distFromCenter < 22
        ? Math.round(h * 0.18)
        : Math.round(h * (0.34 + ((vx * 17) % 26) / 100));
    const swayTip = Math.sin(timeSec * 1.7 + vx * 0.12) * (2.4 + Math.abs(wind));

    for (let vy = 0; vy < maxLen; vy += 2) {
      const t = vy / Math.max(1, maxLen);
      const lx = Math.round(vx + swayTip * t * t);
      ctx.fillStyle = leafPalette[(vx + vy) % leafPalette.length];
      ctx.fillRect(lx, vy, 2, 2);
    }
  }

  // 6. Diagonal Golden Sunbeams & Floating Pollen Motes
  ctx.fillStyle = 'rgba(254, 249, 195, 0.14)';
  ctx.beginPath();
  ctx.moveTo(w * 0.18, 0);
  ctx.lineTo(w * 0.38, 0);
  ctx.lineTo(w * 0.72, h);
  ctx.lineTo(w * 0.42, h);
  ctx.closePath();
  ctx.fill();

  for (let m = 0; m < 18; m++) {
    const mx = Math.round(((m * 39 + timeSec * 6) % Math.max(10, w - 6)));
    const my = Math.round(((m * 23 + Math.sin(timeSec + m) * 8) % Math.max(10, h - 6)));
    ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.fillRect(mx, my, 1, 1);
  }
}