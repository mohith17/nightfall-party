import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');
fs.mkdirSync(publicDir, { recursive: true });

// Minimal standards-compliant RGBA PNG encoder using Node's built-in zlib
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blend(buf, w, h, x, y, r, g, b, a) {
  if (x < 0 || x >= w || y < 0 || y >= h || a <= 0) return;
  const i = (y * w + x) * 4;
  const inv = 1 - a;
  buf[i] = Math.round(r * a + buf[i] * inv);
  buf[i + 1] = Math.round(g * a + buf[i + 1] * inv);
  buf[i + 2] = Math.round(b * a + buf[i + 2] * inv);
  buf[i + 3] = 255;
}

function fillBaseBackdrop(w, h) {
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ty = y / h;
    for (let x = 0; x < w; x++) {
      const tx = x / w;
      // Rich Burgundy-Noir -> Midnight ambient base
      let r = 20 + ty * 20;
      let g = 8 + ty * 6;
      let b = 15 + ty * 18;

      // Top-left rose glow orb
      const d1 = Math.hypot((tx - 0.22) * (w / h), ty - 0.28);
      const g1 = Math.max(0, 1 - d1 / 0.85);
      const glow1 = g1 * g1 * 0.42;
      r += 251 * glow1;
      g += 113 * glow1;
      b += 133 * glow1;

      // Bottom-right indigo-violet glow orb
      const d2 = Math.hypot((tx - 0.8) * (w / h), ty - 0.78);
      const g2 = Math.max(0, 1 - d2 / 0.9);
      const glow2 = g2 * g2 * 0.34;
      r += 129 * glow2;
      g += 140 * glow2;
      b += 248 * glow2;

      const i = (y * w + x) * 4;
      buf[i] = Math.min(255, Math.round(r));
      buf[i + 1] = Math.min(255, Math.round(g));
      buf[i + 2] = Math.min(255, Math.round(b));
      buf[i + 3] = 255;
    }
  }
  return buf;
}

// Crisp anti-aliased 4-point AfterHours sparkle emblem
function drawSparkle(buf, w, h, cx, cy, size, color) {
  const pad = Math.ceil(size * 1.9);
  for (let y = Math.floor(cy - pad); y <= Math.ceil(cy + pad); y++) {
    for (let x = Math.floor(cx - pad); x <= Math.ceil(cx + pad); x++) {
      const dx = Math.abs(x - cx) / size;
      const dy = Math.abs(y - cy) / size;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.8) {
        const halo = Math.pow(Math.max(0, 1 - dist / 1.8), 2.2) * 0.35;
        blend(buf, w, h, x, y, color[0], color[1], color[2], halo);
      }
      const star = Math.pow(dx, 0.56) + Math.pow(dy, 0.56);
      if (star < 1.04) {
        const cov = Math.min(1, Math.max(0, (1.04 - star) / 0.08));
        blend(buf, w, h, x, y, 255, 240, 245, cov);
      }
    }
  }
}

function drawCapsule(buf, w, h, x1, y1, x2, y2, radius, rgb, alpha = 1) {
  const minX = Math.floor(Math.min(x1, x2) - radius - 2);
  const maxX = Math.ceil(Math.max(x1, x2) + radius + 2);
  const minY = Math.floor(Math.min(y1, y2) - radius - 2);
  const maxY = Math.ceil(Math.max(y1, y2) + radius + 2);
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - x1) * vx + (y - y1) * vy) / lenSq));
      const d = Math.hypot(x - (x1 + t * vx), y - (y1 + t * vy));
      if (d < radius + 1.2) {
        const cov = Math.min(1, Math.max(0, (radius + 1.2 - d) / 1.8)) * alpha;
        blend(buf, w, h, x, y, rgb[0], rgb[1], rgb[2], cov);
      }
    }
  }
}

// Clean geometric vector stroke font for sharp OG card typography
const GLYPHS = {
  A: [[0,1,0.5,0],[0.5,0,1,1],[0.22,0.66,0.78,0.66]],
  C: [[0.92,0.18,0.72,0],[0.72,0,0.25,0],[0.25,0,0,0.24],[0,0.24,0,0.76],[0,0.76,0.25,1],[0.25,1,0.72,1],[0.72,1,0.92,0.82]],
  D: [[0,0,0,1],[0,0,0.62,0],[0.62,0,0.94,0.24],[0.94,0.24,0.94,0.76],[0.94,0.76,0.62,1],[0.62,1,0,1]],
  E: [[0,0,0,1],[0,0,0.88,0],[0,0.5,0.72,0.5],[0,1,0.88,1]],
  F: [[0,0,0,1],[0,0,0.88,0],[0,0.5,0.7,0.5]],
  G: [[0.92,0.18,0.72,0],[0.72,0,0.24,0],[0.24,0,0,0.24],[0,0.24,0,0.76],[0,0.76,0.24,1],[0.24,1,0.76,1],[0.76,1,0.96,0.78],[0.96,0.78,0.96,0.52],[0.96,0.52,0.54,0.52]],
  H: [[0,0,0,1],[0.96,0,0.96,1],[0,0.5,0.96,0.5]],
  I: [[0.2,0,0.8,0],[0.5,0,0.5,1],[0.2,1,0.8,1]],
  L: [[0,0,0,1],[0,1,0.84,1]],
  M: [[0,1,0,0],[0,0,0.5,0.56],[0.5,0.56,1,0],[1,0,1,1]],
  N: [[0,1,0,0],[0,0,0.96,1],[0.96,1,0.96,0]],
  O: [[0.24,0,0.76,0],[0.76,0,1,0.24],[1,0.24,1,0.76],[1,0.76,0.76,1],[0.76,1,0.24,1],[0.24,1,0,0.76],[0,0.76,0,0.24],[0,0.24,0.24,0]],
  R: [[0,0,0,1],[0,0,0.72,0],[0.72,0,0.92,0.14],[0.92,0.14,0.92,0.38],[0.92,0.38,0.72,0.52],[0.72,0.52,0,0.52],[0.46,0.52,0.94,1]],
  S: [[0.9,0.16,0.72,0],[0.72,0,0.22,0],[0.22,0,0.06,0.16],[0.06,0.16,0.06,0.34],[0.06,0.34,0.22,0.48],[0.22,0.48,0.78,0.52],[0.78,0.52,0.94,0.66],[0.94,0.66,0.94,0.84],[0.94,0.84,0.76,1],[0.76,1,0.22,1],[0.22,1,0.06,0.84]],
  T: [[0,0,1,0],[0.5,0,0.5,1]],
  U: [[0,0,0,0.76],[0,0.76,0.22,1],[0.22,1,0.76,1],[0.76,1,0.96,0.76],[0.96,0.76,0.96,0]],
  V: [[0,0,0.5,1],[0.5,1,1,0]],
  '-': [[0.15,0.5,0.85,0.5]],
  '•': [[0.5,0.5,0.5,0.5]],
};

function drawTextCentered(buf, w, h, text, centerY, charW, charH, gap, strokeR, rgb, alpha = 1) {
  const totalW = text.length * charW + (text.length - 1) * gap;
  let x = (w - totalW) / 2;
  const topY = centerY - charH / 2;

  for (const ch of text) {
    const segs = GLYPHS[ch];
    if (segs) {
      for (const [x1, y1, x2, y2] of segs) {
        drawCapsule(buf, w, h, x + x1 * charW, topY + y1 * charH, x + x2 * charW, topY + y2 * charH, strokeR, rgb, alpha);
      }
    }
    x += charW + gap;
  }
}

// 1. Generate Square App Icons (180, 192, 512)
for (const [filename, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  const buf = fillBaseBackdrop(size, size);
  drawSparkle(buf, size, size, size * 0.5, size * 0.48, size * 0.3, [251, 113, 133]);
  drawSparkle(buf, size, size, size * 0.72, size * 0.28, size * 0.08, [129, 140, 248]);
  fs.writeFileSync(path.join(publicDir, filename), encodePng(size, size, buf));
}

// 2. Generate 1200x630 WhatsApp / IG / X OpenGraph Social Card
const ogW = 1200;
const ogH = 630;
const ogBuf = fillBaseBackdrop(ogW, ogH);

// Crisp inner glass frame border
const pad = 34;
drawCapsule(ogBuf, ogW, ogH, pad, pad, ogW - pad, pad, 1.5, [251, 113, 133], 0.35);
drawCapsule(ogBuf, ogW, ogH, pad, ogH - pad, ogW - pad, ogH - pad, 1.5, [251, 113, 133], 0.35);
drawCapsule(ogBuf, ogW, ogH, pad, pad, pad, ogH - pad, 1.5, [251, 113, 133], 0.35);
drawCapsule(ogBuf, ogW, ogH, ogW - pad, pad, ogW - pad, ogH - pad, 1.5, [251, 113, 133], 0.35);

// Brand Emblem + Headlines
drawSparkle(ogBuf, ogW, ogH, ogW / 2, 165, 58, [251, 113, 133]);
drawSparkle(ogBuf, ogW, ogH, ogW / 2 + 54, 128, 16, [129, 140, 248]);
drawTextCentered(ogBuf, ogW, ogH, 'AFTERHOURS', 305, 52, 74, 18, 6.2, [253, 242, 248], 1);
drawTextCentered(ogBuf, ogW, ogH, 'LATE-NIGHT VOICE LOUNGE', 410, 20, 28, 9, 2.5, [251, 113, 133], 0.96);
drawTextCentered(ogBuf, ogW, ogH, 'MAFIA • UNDERCOVER • COUNCIL • SOLO', 495, 13, 19, 7, 1.7, [229, 184, 201], 0.84);

fs.writeFileSync(path.join(publicDir, 'og-card.png'), encodePng(ogW, ogH, ogBuf));

// 3. Generate Crisp SVG Favicon
const svgFavicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <radialGradient id="bg" cx="30%" cy="25%" r="85%">
      <stop offset="0%" stop-color="#3b1224"/>
      <stop offset="100%" stop-color="#16090e"/>
    </radialGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#bg)"/>
  <path d="M32 10 L37.5 26.5 L54 32 L37.5 37.5 L32 54 L26.5 37.5 L10 32 L26.5 26.5 Z" fill="#fdf2f8"/>
  <circle cx="48" cy="17" r="3" fill="#fb7185"/>
</svg>`;
fs.writeFileSync(path.join(publicDir, 'favicon.svg'), svgFavicon);

console.log('Generated brand assets in client/public/: og-card.png, apple-touch-icon.png, icon-192.png, icon-512.png, favicon.svg');