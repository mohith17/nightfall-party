import { useState } from 'react';
import { Brain, Coffee, Flame, Gamepad2, Lock, Sparkles, Theater, Zap } from 'lucide-react';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';
import { SafeBoundary } from '../ui/primitives/SafeBoundary';
import { FocusLoftView } from '../components/solo/FocusLoftView';
import { FakeoutReflexGame } from '../components/solo/FakeoutReflexGame';
import { MidnightAlibiGame } from '../components/solo/MidnightAlibiGame';
import { DesiWordPulseGame } from '../components/solo/DesiWordPulseGame';

type ActiveSoloModule = 'HUB' | 'focus-loft' | 'reflex-duel' | 'alibi-case' | 'word-pulse';

interface SoloItemMeta {
  id: ActiveSoloModule | 'read-room';
  title: string;
  vibe: string;
  desc: string;
  icon: JSX.Element;
  playable: boolean;
}

const SOLO_ITEMS: SoloItemMeta[] = [
  {
    id: 'focus-loft',
    title: 'Focus & Study Loft + Soundscapes',
    vibe: 'LIVE NOW',
    desc: '25/50m Pomodoro clock, Tonight’s Tasks scratchpad, Lo-Fi radio & 4-channel ambient mixer.',
    icon: <Coffee size={20} />,
    playable: true,
  },
  {
    id: 'alibi-case',
    title: 'Midnight Alibi (Daily Mystery)',
    vibe: 'DAILY · LIVE',
    desc: '4 suspects, 2 timestamps, 1 contradiction every midnight IST with a Wordle-style share grid.',
    icon: <Sparkles size={20} />,
    playable: true,
  },
  {
    id: 'word-pulse',
    title: 'Desi Word Pulse',
    vibe: 'DAILY · LIVE',
    desc: 'Guess today’s Indian & pop-culture secret word using live Cold-to-Hot closeness hints.',
    icon: <Brain size={20} />,
    playable: true,
  },
  {
    id: 'reflex-duel',
    title: 'Fakeout Reflex',
    vibe: 'LIVE NOW',
    desc: '5-round 2 AM reflex run: smash Emerald flashes, dodge Crimson fakeout traps & flex your ms PB.',
    icon: <Zap size={20} />,
    playable: true,
  },
  {
    id: 'read-room',
    title: 'Read the Room (Mafia Drill)',
    vibe: 'NEXT · SPRINT 4C',
    desc: '5 scripted suspects drop 2 rounds of banter — play Detective and expose the 2 lying Mafia.',
    icon: <Theater size={20} />,
    playable: false,
  },
];

export function SoloPage() {
  const [activeModule, setActiveModule] = useState<ActiveSoloModule>('HUB');

  const fallbackBox = (label: string) => (
    <div style={{ padding: 28, textAlign: 'center' }}>
      <p>{label} hit a snag.</p>
      <PillButton onClick={() => setActiveModule('HUB')} style={{ marginTop: 10 }}>
        Back to Solo Hub
      </PillButton>
    </div>
  );

  if (activeModule === 'focus-loft') {
    return (
      <SafeBoundary name="Solo:FocusLoft" fallback={fallbackBox('Focus Loft')}>
        <FocusLoftView onBack={() => setActiveModule('HUB')} />
      </SafeBoundary>
    );
  }

  if (activeModule === 'alibi-case') {
    return (
      <SafeBoundary name="Solo:MidnightAlibi" fallback={fallbackBox('Midnight Alibi')}>
        <MidnightAlibiGame onBack={() => setActiveModule('HUB')} />
      </SafeBoundary>
    );
  }

  if (activeModule === 'word-pulse') {
    return (
      <SafeBoundary name="Solo:DesiWordPulse" fallback={fallbackBox('Desi Word Pulse')}>
        <DesiWordPulseGame onBack={() => setActiveModule('HUB')} />
      </SafeBoundary>
    );
  }

  if (activeModule === 'reflex-duel') {
    return (
      <SafeBoundary name="Solo:FakeoutReflex" fallback={fallbackBox('Fakeout Reflex')}>
        <FakeoutReflexGame onBack={() => setActiveModule('HUB')} />
      </SafeBoundary>
    );
  }

  return (
    <div style={{ maxWidth: 740, margin: '24px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      <GlassCard style={{ padding: 22, display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--accent)', fontWeight: 800, fontSize: '0.78rem' }}>
            <Gamepad2 size={16} /> SOLO ARCADE & FOCUS LOFT
          </div>
          <span className="bloomm-pill" style={{ padding: '4px 10px', fontSize: '0.72rem' }}>
            <Flame size={13} color="var(--accent)" /> Daily IST Resets
          </span>
        </div>

        <h1 style={{ fontSize: '1.5rem', marginTop: 2 }}>Hang Out Solo Anytime</h1>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
          Crack today’s Midnight Alibi, heat up Desi Word Pulse, test your 2 AM reflexes, or lock in with ambient Focus Loft.
        </p>
      </GlassCard>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 12 }}>
        {SOLO_ITEMS.map((item) => (
          <GlassCard
            key={item.id}
            interactive={item.playable}
            onClick={() => {
              if (item.playable && item.id !== 'read-room') {
                setActiveModule(item.id);
              }
            }}
            style={{
              padding: 18,
              display: 'grid',
              gap: 10,
              opacity: item.playable ? 1 : 0.72,
              borderColor: item.playable ? 'var(--accent)' : 'var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--accent)' }}>{item.icon}</span>
              <span
                className="bloomm-pill"
                style={{
                  padding: '3px 9px',
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  background: item.playable ? 'var(--accent)' : 'var(--bg-pill)',
                  color: item.playable ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {!item.playable && <Lock size={10} />}
                {item.vibe}
              </span>
            </div>

            <div>
              <div style={{ fontWeight: 900, fontSize: '1rem' }}>{item.title}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                {item.desc}
              </div>
            </div>

            <PillButton
              variant={item.playable ? 'primary' : 'pill'}
              disabled={!item.playable}
              style={{ justifyContent: 'center', fontSize: '0.78rem' }}
            >
              {item.playable ? 'Play Now' : 'Building Next'}
            </PillButton>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}