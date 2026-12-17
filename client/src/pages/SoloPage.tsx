import { useState } from 'react';
import { Brain, Flame, Gamepad2, Lock, Sparkles, Timer, Zap } from 'lucide-react';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';

interface SoloGameMeta {
  id: string;
  title: string;
  vibe: string;
  desc: string;
  icon: JSX.Element;
  playable: boolean;
}

// Modular Solo Arcade registry — drop in real solo games here as we build them
const SOLO_GAMES: SoloGameMeta[] = [
  {
    id: 'word-pulse',
    title: 'Daily Word Deduction',
    vibe: 'DAILY PUZZLE',
    desc: 'Crack the hidden word using hot/cold closeness hints before your streak resets at midnight.',
    icon: <Brain size={20} />,
    playable: false,
  },
  {
    id: 'alibi-case',
    title: 'Midnight Alibi',
    vibe: 'SOLO DETECTIVE',
    desc: 'Interrogate 4 AI/scripted suspects in 90 seconds and spot the one contradiction in their timeline.',
    icon: <Sparkles size={20} />,
    playable: false,
  },
  {
    id: 'memory-grid',
    title: 'Neon Memory Matrix',
    vibe: 'ENDLESS STREAK',
    desc: 'Memorize escalating light patterns at 2 AM and climb the global AfterHours leaderboard.',
    icon: <Zap size={20} />,
    playable: false,
  },
  {
    id: 'reflex-duel',
    title: 'Split-Second Reflex',
    vibe: 'SPEED RUN',
    desc: 'Test your reaction speed under fake-out traps and flex your millisecond PB on your profile.',
    icon: <Timer size={20} />,
    playable: false,
  },
];

export function SoloPage() {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <div style={{ maxWidth: 680, margin: '24px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      {/* Solo Arcade Header */}
      <GlassCard style={{ padding: 22, display: 'grid', gap: 8 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              color: 'var(--accent)',
              fontWeight: 800,
              fontSize: '0.78rem',
            }}
          >
            <Gamepad2 size={16} /> SOLO ARCADE · ZERO SQUAD NEEDED
          </div>

          <span className="bloomm-pill" style={{ padding: '4px 10px', fontSize: '0.72rem' }}>
            <Flame size={13} color="var(--accent)" /> Daily Streaks Coming Soon
          </span>
        </div>

        <h1 style={{ fontSize: '1.5rem', marginTop: 2 }}>Late-Night Solo Games</h1>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
          Friends offline or taking forever to join? Warm up solo, rack up XP, and unlock rare Flex Closet auras.
        </p>
      </GlassCard>

      {/* Modular Solo Game Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 12,
        }}
      >
        {SOLO_GAMES.map((game) => {
          const isPicked = selectedId === game.id;
          return (
            <GlassCard
              key={game.id}
              interactive
              onClick={() => setSelectedId(game.id)}
              style={{
                padding: 18,
                display: 'grid',
                gap: 10,
                borderColor: isPicked ? 'var(--accent)' : 'var(--border-subtle)',
                background: isPicked ? 'var(--accent-soft)' : 'var(--bg-card)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--accent)' }}>{game.icon}</span>
                <span
                  className="bloomm-pill"
                  style={{ padding: '3px 9px', fontSize: '0.66rem', fontWeight: 800 }}
                >
                  {!game.playable && <Lock size={10} />}
                  {game.vibe}
                </span>
              </div>

              <div>
                <div style={{ fontWeight: 900, fontSize: '1rem' }}>{game.title}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                  {game.desc}
                </div>
              </div>

              <PillButton
                variant={game.playable ? 'primary' : 'pill'}
                disabled={!game.playable}
                style={{ justifyContent: 'center', fontSize: '0.76rem' }}
              >
                {game.playable ? 'Play Now' : 'Building Soon'}
              </PillButton>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}