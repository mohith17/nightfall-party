import { MatchRecapPayload, ThemeId } from '@nightfall/shared';

interface CardPalette {
  bgTop: string;
  bgBot: string;
  orbA: string;
  orbB: string;
  cardBg: string;
  cardBorder: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  pillBg: string;
}

const CARD_PALETTES: Record<ThemeId, CardPalette> = {
  'pastel-cream': {
    bgTop: '#fdf6f0',
    bgBot: '#f5ded4',
    orbA: 'rgba(224, 122, 143, 0.34)',
    orbB: 'rgba(251, 191, 36, 0.28)',
    cardBg: 'rgba(255, 255, 255, 0.86)',
    cardBorder: 'rgba(224, 122, 143, 0.36)',
    textPrimary: '#2d2327',
    textMuted: '#7a686f',
    accent: '#e07a8f',
    pillBg: 'rgba(224, 122, 143, 0.16)',
  },
  'burgundy-noir': {
    bgTop: '#16090e',
    bgBot: '#2d0c19',
    orbA: 'rgba(251, 113, 133, 0.35)',
    orbB: 'rgba(192, 38, 211, 0.24)',
    cardBg: 'rgba(38, 15, 25, 0.86)',
    cardBorder: 'rgba(251, 113, 133, 0.36)',
    textPrimary: '#fdf2f8',
    textMuted: '#e5b8c9',
    accent: '#fb7185',
    pillBg: 'rgba(251, 113, 133, 0.18)',
  },
  'midnight-slate': {
    bgTop: '#070b14',
    bgBot: '#111d38',
    orbA: 'rgba(129, 140, 248, 0.38)',
    orbB: 'rgba(56, 189, 248, 0.24)',
    cardBg: 'rgba(15, 23, 42, 0.84)',
    cardBorder: 'rgba(129, 140, 248, 0.38)',
    textPrimary: '#f8fafc',
    textMuted: '#94a3b8',
    accent: '#818cf8',
    pillBg: 'rgba(129, 140, 248, 0.2)',
  },
  'emerald-velvet': {
    bgTop: '#040d0a',
    bgBot: '#0c2b21',
    orbA: 'rgba(52, 211, 153, 0.34)',
    orbB: 'rgba(20, 184, 166, 0.24)',
    cardBg: 'rgba(10, 31, 25, 0.86)',
    cardBorder: 'rgba(52, 211, 153, 0.38)',
    textPrimary: '#ecfdf5',
    textMuted: '#94cbb8',
    accent: '#34d399',
    pillBg: 'rgba(52, 211, 153, 0.18)',
  },
  'cyber-dusk': {
    bgTop: '#090516',
    bgBot: '#1d0e42',
    orbA: 'rgba(34, 211, 238, 0.36)',
    orbB: 'rgba(232, 121, 249, 0.28)',
    cardBg: 'rgba(23, 14, 46, 0.86)',
    cardBorder: 'rgba(192, 132, 252, 0.42)',
    textPrimary: '#f5f3ff',
    textMuted: '#c4b5fd',
    accent: '#22d3ee',
    pillBg: 'rgba(34, 211, 238, 0.18)',
  },
  'obsidian-gold': {
    bgTop: '#050507',
    bgBot: '#1a140a',
    orbA: 'rgba(245, 158, 11, 0.34)',
    orbB: 'rgba(217, 119, 6, 0.24)',
    cardBg: 'rgba(20, 19, 22, 0.88)',
    cardBorder: 'rgba(245, 158, 11, 0.4)',
    textPrimary: '#fafaf9',
    textMuted: '#c8bfa8',
    accent: '#f59e0b',
    pillBg: 'rgba(245, 158, 11, 0.18)',
  },
};

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  lines.forEach((line, idx) => {
    ctx.fillText(line, centerX, startY + idx * lineHeight);
  });
  return startY + lines.length * lineHeight;
}

export async function renderRecapStoryPng(recap: MatchRecapPayload): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const activeTheme = (document.documentElement.dataset.theme as ThemeId) || 'midnight-slate';
  const pal = CARD_PALETTES[activeTheme] ?? CARD_PALETTES['midnight-slate'];
  const roomMatch = window.location.pathname.match(/\/room\/([A-Z0-9]{4})/i);
  const roomCode = roomMatch?.[1]?.toUpperCase() ?? '';
  const hostDisplay = window.location.host || 'afterhours.pages.dev';

  const bg = ctx.createLinearGradient(0, 0, W * 0.3, H);
  bg.addColorStop(0, pal.bgTop);
  bg.addColorStop(1, pal.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const orb1 = ctx.createRadialGradient(220, 320, 40, 220, 320, 560);
  orb1.addColorStop(0, pal.orbA);
  orb1.addColorStop(1, 'transparent');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, W, H);

  const orb2 = ctx.createRadialGradient(880, 1520, 40, 880, 1520, 620);
  orb2.addColorStop(0, pal.orbB);
  orb2.addColorStop(1, 'transparent');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = pal.cardBorder;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(42, 42, W - 84, H - 84, 52);
  ctx.stroke();

  const brandLabel = roomCode ? `✦ AFTERHOURS · ROOM ${roomCode}` : '✦ AFTERHOURS · MATCH RECAP';
  ctx.font = '800 30px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  const pillW = Math.min(W - 160, ctx.measureText(brandLabel).width + 80);
  ctx.fillStyle = pal.pillBg;
  ctx.beginPath();
  ctx.roundRect((W - pillW) / 2, 118, pillW, 68, 999);
  ctx.fill();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = pal.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(brandLabel, W / 2, 152);

  ctx.fillStyle = pal.textPrimary;
  ctx.font = '900 66px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  const afterHeadlineY = drawWrappedText(ctx, recap.headline, W / 2, 290, W - 160, 82, 2);

  ctx.fillStyle = pal.textMuted;
  ctx.font = '700 30px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillText('TONIGHT’S SQUAD AWARDS', W / 2, afterHeadlineY + 34);

  const featured = recap.players.slice(0, 6);
  const startY = afterHeadlineY + 95;
  const rowH = featured.length <= 5 ? 196 : 168;
  const gap = 24;

  featured.forEach((p, idx) => {
    const y = startY + idx * (rowH + gap);
    const x = 84;
    const cardW = W - 168;

    ctx.fillStyle = pal.cardBg;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, rowH, 34);
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? pal.accent : pal.cardBorder;
    ctx.lineWidth = idx === 0 ? 3 : 2;
    ctx.stroke();

    ctx.fillStyle = pal.pillBg;
    ctx.beginPath();
    ctx.arc(x + 86, y + rowH / 2, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '46px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.awardBadge || '✨', x + 86, y + rowH / 2 + 4);

    ctx.textAlign = 'left';
    ctx.fillStyle = pal.textPrimary;
    ctx.font = '800 38px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    const safeName = p.playerName.length > 16 ? `${p.playerName.slice(0, 15)}…` : p.playerName;
    ctx.fillText(safeName, x + 160, y + rowH * 0.37);

    ctx.fillStyle = pal.textMuted;
    ctx.font = '600 26px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    ctx.fillText(
      `${p.role}  ·  ${p.speakingSeconds}s talked  ·  ${p.susCount} sus`,
      x + 160,
      y + rowH * 0.69
    );

    ctx.font = '800 26px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    const awardText = p.awardTitle;
    const badgeW = Math.min(340, ctx.measureText(awardText).width + 44);
    const bx = x + cardW - badgeW - 32;
    const by = y + (rowH - 58) / 2;

    ctx.fillStyle = pal.pillBg;
    ctx.beginPath();
    ctx.roundRect(bx, by, badgeW, 58, 999);
    ctx.fill();

    ctx.fillStyle = pal.accent;
    ctx.textAlign = 'center';
    ctx.fillText(awardText, bx + badgeW / 2, by + 30);
  });

  const footerY = H - 190;
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.textPrimary;
  ctx.font = '800 36px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillText('Think your squad can survive our lobby?', W / 2, footerY);

  ctx.fillStyle = pal.accent;
  ctx.font = '800 32px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillText(`Play free at  ${hostDisplay}`, W / 2, footerY + 56);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export PNG'));
    }, 'image/png');
  });
}

export async function shareOrDownloadRecapCard(
  recap: MatchRecapPayload,
  forceDownload = false
): Promise<string> {
  const blob = await renderRecapStoryPng(recap);
  const file = new File([blob], `afterhours-recap-${Date.now()}.png`, { type: 'image/png' });

  if (
    !forceDownload &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    navigator.canShare?.({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: 'AfterHours Match Recap',
        text: `${recap.headline} — Pull up to our next lobby on AfterHours!`,
        files: [file],
      });
      return 'Shared to your squad!';
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return '';
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return '9:16 Story PNG saved — drop it on WhatsApp Status or IG Story!';
}