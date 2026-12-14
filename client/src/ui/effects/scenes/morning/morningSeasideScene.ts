import { SceneRenderContext } from '../sceneTypes';

export function drawMorningSeasideScene({ ctx, w, h, timeSec, pointer }: SceneRenderContext): void {
  const horizonY = Math.round(h * 0.44);
  const floorY = Math.round(h * 0.63);
  const archL = Math.round(w * 0.23);
  const archR = Math.round(w * 0.77);
  const archW = archR - archL;
  const archTop = Math.round(h * 0.09);
  const breeze = Math.sin(timeSec * 1.3) * 0.7 + (pointer.x - 0.5) * 3.0;

  // 1. Warm Sunlit Morning Sky & Turquoise Sea Outside Balcony
  const skyGrad = ctx.createLinearGradient(0, archTop, 0, horizonY);
  skyGrad.addColorStop(0, '#60a5fa');
  skyGrad.addColorStop(0.55, '#bae6fd');
  skyGrad.addColorStop(1, '#fef9c3');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(archL, archTop, archW, horizonY - archTop);

  // Fluffy Soft Morning Clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  const cloudShift = (timeSec * 1.6) % (archW + 40);
  for (let c = 0; c < 3; c++) {
    const cx = archL + ((cloudShift + c * Math.round(archW * 0.36)) % Math.max(10, archW - 18));
    const cy = archTop + 8 + c * 6;
    ctx.fillRect(Math.round(cx), cy, 22, 4);
    ctx.fillRect(Math.round(cx + 4), cy - 3, 14, 3);
    ctx.fillRect(Math.round(cx + 7), cy - 5, 8, 2);
  }

  // Distant Green-Blue Headland
  ctx.fillStyle = '#6495b8';
  ctx.beginPath();
  ctx.moveTo(archL, horizonY);
  ctx.quadraticCurveTo(archL + archW * 0.22, horizonY - 8, archL + archW * 0.44, horizonY);
  ctx.closePath();
  ctx.fill();

  // Gliding Seagulls
  ctx.fillStyle = '#ffffff';
  for (let g = 0; g < 4; g++) {
    const gx = archL + (((timeSec * (4.5 + g * 0.8) + g * 28) % Math.max(12, archW - 10)) + 4);
    const gy = archTop + 10 + g * 5 + Math.sin(timeSec * 3.8 + g) * 1.5;
    ctx.fillRect(Math.round(gx), Math.round(gy), 3, 1);
    ctx.fillRect(Math.round(gx - 2), Math.round(gy - 1), 2, 1);
    ctx.fillRect(Math.round(gx + 3), Math.round(gy - 1), 2, 1);
  }

  // Sparkling Coastal Sea
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, floorY);
  seaGrad.addColorStop(0, '#38bdf8');
  seaGrad.addColorStop(0.5, '#0284c7');
  seaGrad.addColorStop(1, '#0369a1');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(archL, horizonY, archW, floorY - horizonY);

  for (let row = horizonY + 2; row < floorY - 5; row += 2) {
    const waveOff = Math.sin(timeSec * 2.3 + row * 0.55) * 6;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    const sx = archL + archW * 0.5 + waveOff + Math.sin(row * 2.7) * (archW * 0.26);
    ctx.fillRect(Math.round(sx), row, 6, 1);
  }

  // Distant White Sailboat
  const boatX = archL + ((timeSec * 1.5 + 24) % Math.max(14, archW - 14));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(boatX, horizonY + 5);
  ctx.lineTo(boatX, horizonY);
  ctx.lineTo(boatX + 4, horizonY + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9a3412';
  ctx.fillRect(Math.round(boatX - 2), horizonY + 5, 7, 2);

  // Cozy Balcony Railing & Flower Planter Box
  const railY = Math.round(floorY - (floorY - horizonY) * 0.34);
  ctx.fillStyle = '#334155';
  ctx.fillRect(archL, railY, archW, 2);
  ctx.fillRect(archL, floorY - 3, archW, 3);
  for (let bx = archL + 3; bx < archR; bx += 6) {
    ctx.fillRect(bx, railY, 1, floorY - railY);
  }
  // Tiny Pink & Yellow Balcony Flowers
  for (let fx = archL + 8; fx < archR - 8; fx += 12) {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(fx, railY - 2, 6, 2);
    ctx.fillStyle = fx % 24 === 0 ? '#fb7185' : '#fde047';
    ctx.fillRect(fx + 1, railY - 3, 2, 1);
    ctx.fillRect(fx + 4, railY - 3, 2, 1);
  }

  // 2. Cozy Cream Plaster Walls & Warm Honey Oak Floor
  ctx.fillStyle = '#e7dccb';
  ctx.fillRect(0, 0, archL, floorY);
  ctx.fillRect(archR, 0, w - archR, floorY);
  ctx.fillRect(0, 0, w, archTop + 5);

  // Soft Wall Wainscoting Trim
  ctx.fillStyle = '#d6c5ae';
  ctx.fillRect(0, Math.round(floorY - 14), archL, 14);
  ctx.fillRect(archR, Math.round(floorY - 14), w - archR, 14);

  // Arched Window Frame
  ctx.strokeStyle = '#fffbf5';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(archL, floorY);
  ctx.lineTo(archL, archTop + archW * 0.22);
  ctx.arc(archL + archW * 0.5, archTop + archW * 0.22, archW * 0.5, Math.PI, 0);
  ctx.lineTo(archR, floorY);
  ctx.stroke();

  // Warm Honey Parquet Wood Floor
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
  floorGrad.addColorStop(0, '#b07848');
  floorGrad.addColorStop(0.55, '#925e34');
  floorGrad.addColorStop(1, '#734623');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, w, h - floorY);

  for (let fy = floorY + 4; fy < h; fy += 5) {
    ctx.fillStyle = 'rgba(62, 33, 14, 0.28)';
    ctx.fillRect(0, fy, w, 1);
  }

  // Golden Morning Sunbeam Pool on Floor
  ctx.fillStyle = 'rgba(254, 249, 195, 0.3)';
  ctx.beginPath();
  ctx.moveTo(archL + 4, floorY);
  ctx.lineTo(archR - 4, floorY);
  ctx.lineTo(archR + 18, h);
  ctx.lineTo(archL - 18, h);
  ctx.closePath();
  ctx.fill();

  // Softly Swaying Cream Sheer Curtains
  ctx.fillStyle = 'rgba(255, 252, 245, 0.88)';
  for (let y = archTop + 8; y < floorY; y++) {
    const sway = Math.sin((y - archTop) * 0.12 + timeSec * 1.9) * (1.8 + Math.abs(breeze) * 0.5);
    const leftW = Math.max(5, Math.round(10 + sway));
    const rightW = Math.max(5, Math.round(10 - sway));
    ctx.fillRect(archL, y, leftW, 1);
    ctx.fillRect(archR - rightW, y, rightW, 1);
  }

  // 3. Left Upright Piano, Sheet Music & Warm Amber Lamp
  const pianoW = Math.max(18, Math.round(archL * 0.72));
  const pianoTop = Math.round(floorY - h * 0.25);
  ctx.fillStyle = '#4a2c1b';
  ctx.fillRect(4, pianoTop, pianoW, Math.round(h * 0.28));
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(6, Math.round(floorY - h * 0.11), pianoW - 4, 3);
  // Sheet Music Stand
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(Math.round(pianoW * 0.35), pianoTop - 5, 7, 5);

  // Cozy Brass Table Lamp
  const lampX = Math.round(pianoW * 0.68);
  const lampY = pianoTop - 7;
  ctx.fillStyle = '#fde047';
  ctx.fillRect(lampX - 3, lampY, 7, 5);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
  ctx.beginPath();
  ctx.arc(lampX, lampY + 2, 14, 0, Math.PI * 2);
  ctx.fill();

  // 4. Right Wooden Bookshelf & Potted Monstera Plant
  const shelfX = archR + 6;
  const shelfW = Math.max(16, w - shelfX - 4);
  ctx.fillStyle = '#5c361e';
  ctx.fillRect(shelfX, Math.round(h * 0.16), shelfW, Math.round(floorY - h * 0.14));
  const bookColors = ['#fb7185', '#38bdf8', '#4ade80', '#fbbf24', '#c084fc'];
  for (let sy = Math.round(h * 0.21); sy < floorY - 6; sy += 9) {
    ctx.fillStyle = '#3b2110';
    ctx.fillRect(shelfX + 2, sy + 6, shelfW - 4, 1);
    for (let bx = shelfX + 3; bx < shelfX + shelfW - 4; bx += 4) {
      ctx.fillStyle = bookColors[(bx + sy) % bookColors.length];
      ctx.fillRect(bx, sy, 3, 6);
    }
  }

  // Potted Green Plant beside Bookshelf
  const potX = archR - 10;
  ctx.fillStyle = '#c2410c';
  ctx.fillRect(potX - 3, floorY - 6, 7, 6);
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(potX, floorY - 9, 5, 0, Math.PI * 2);
  ctx.fill();

  // 5. Center Soft Cream Rug, Round Oak Coffee Table, Steaming Mug & Sleeping Ginger Cat
  const cx = Math.round(w * 0.5);
  const rugY = Math.round(floorY + (h - floorY) * 0.46);
  ctx.fillStyle = '#f5efe6';
  ctx.beginPath();
  ctx.ellipse(cx, rugY, Math.round(archW * 0.44), Math.round((h - floorY) * 0.36), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e07a8f';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Round Coffee Table
  const tableY = Math.round(floorY + (h - floorY) * 0.31);
  ctx.fillStyle = '#6b3e21';
  ctx.fillRect(cx - 3, tableY, 6, 16);
  ctx.fillStyle = '#b87a48';
  ctx.beginPath();
  ctx.ellipse(cx, tableY, 22, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Open Book & Steaming Ceramic Mug
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 13, tableY - 3, 10, 4);
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(cx + 5, tableY - 3, 4, 3);
  const steamOff = Math.floor((timeSec * 4) % 7);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fillRect(cx + 6, tableY - 5 - steamOff, 1, 3);

  // Curled-Up Ginger Cat on Plush Cushion
  const catX = Math.round(cx - archW * 0.25);
  const catY = Math.round(tableY + 8);
  ctx.fillStyle = '#e07a8f';
  ctx.beginPath();
  ctx.ellipse(catX, catY + 3, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const breathe = Math.sin(timeSec * 2.1) * 0.7;
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.ellipse(catX, Math.round(catY - breathe), 8, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cat Ears & Curled Tail
  ctx.fillRect(catX - 6, Math.round(catY - 4 - breathe), 2, 2);
  ctx.fillRect(catX - 3, Math.round(catY - 4 - breathe), 2, 2);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(catX + 6, catY + 1, 4, 2);
}