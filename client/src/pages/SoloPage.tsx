import { useEffect, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Clock,
  Coffee,
  Gamepad2,
  Sparkles,
  Theater,
  Zap,
} from 'lucide-react';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';
import { SafeBoundary } from '../ui/primitives/SafeBoundary';
import { FocusLoftView } from '../components/solo/FocusLoftView';
import { FakeoutReflexGame } from '../components/solo/FakeoutReflexGame';
import { MidnightAlibiGame } from '../components/solo/MidnightAlibiGame';
import { DesiWordPulseGame } from '../components/solo/DesiWordPulseGame';
import { ReadTheRoomGame } from '../components/solo/ReadTheRoomGame';
import {
  formatIstCountdown,
  getMsUntilNextIstMidnight,
  isDailySolvedToday,
} from '../components/solo/istDaily';

type ActiveSoloModule =
  | 'HUB'
  | 'focus-loft'
  | 'alibi-case'
  | 'word-pulse'
  | 'read-room'
  | 'reflex-duel';

interface SoloItemMeta {
  id: Exclude<ActiveSoloModule, 'HUB'>;
  title: string;
  vibe: string;
  desc: string;
  icon: JSX.Element;
  dailyPrefix?: string;
}

const SOLO_ITEMS: SoloItemMeta[] = [
  {
    id: 'focus-loft',
    title: 'Focus & Study Loft + Soundscapes',
    vibe: 'CHILL ACTIVITY',
    desc: '25/50m Pomodoro clock, Tonight’s Tasks scratchpad, Lo-Fi radio & 4-channel ambient mixer.',
    icon: <Coffee size={20} />,
  },
  {
    id: 'alibi-case',
    title: 'Midnight Alibi (Daily Mystery)',
    vibe: 'DAILY · LIVE',
    desc: '4 suspects, 2 verified timestamps, 1 contradiction every midnight IST with a shareable grid.',
    icon: <Sparkles size={20} />,
    dailyPrefix: 'afterhours_alibi',
  },
  {
    id: 'word-pulse',
    title: 'Desi Word Pulse',
    vibe: 'DAILY · LIVE',
    desc: 'Guess today’s Indian & pop-culture secret word using live Cold-to-Hot closeness hints.',
    icon: <Brain size={20} />,
    dailyPrefix: 'afterhours_wordpulse',
  },
  {
    id: 'read-room',
    title: 'Read the Room (Mafia Drill)',
    vibe: 'DAILY · NEW',
    desc: '5 suspects drop 2 rounds of chat banter — use 1 Detective Scan and catch the 2 lying Mafia.',
    icon: <Theater size={20} />,
    dailyPrefix: 'afterhours_readroom',
  },
  {
    id: 'reflex-duel',
    title: 'Fakeout Reflex',
    vibe: 'SPEED RUN',
    desc: '5-round 2 AM reflex run: smash Emerald flashes, dodge Crimson fakeout traps & flex your ms PB.',
    icon: <Zap size={20} />,
  },
];

export function SoloPage() {
  const [activeModule, setActiveModule] = useState<ActiveSoloModule>('HUB');
  const [resetCountdown, setResetCountdown] = useState(() =>
    formatIstCountdown(getMsUntilNextIstMidnight())
  );

  // Live ticking countdown to Midnight IST (12:00 AM)
  useEffect(() => {
    const id = window.setInterval(() => {
      setResetCountdown(formatIstCountdown(getMsUntilNextIstMidnight()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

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
  if (activeModule === 'read-room') {
    return (
      <SafeBoundary name="Solo:ReadTheRoom" fallback={fallbackBox('Read the Room')}>
        <ReadTheRoomGame onBack={() => setActiveModule('HUB')} />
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

          {/* Live Ticking Midnight IST Reset Clock */}
          <span
            className="bloomm-pill"
            title="Daily Midnight Alibi, Desi Word Pulse & Read the Room puzzles reset at 12:00 AM IST"
            style={{
              padding: '4px 11px',
              fontSize: '0.72rem',
              fontVariantNumeric: 'tabular-nums',
              borderColor: 'var(--accent)',
            }}
          >
            <Clock size={13} color="var(--accent)" />
            <span>Next IST Drop: {resetCountdown}</span>
          </span>
        </div>

        <h1 style={{ fontSize: '1.5rem', marginTop: 2 }}>Hang Out Solo Anytime</h1>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
          Crack today’s 3 daily IST mysteries & drills, push your reflex PB, or lock in with ambient rain and Lo-Fi in Focus Loft.
        </p>
      </GlassCard>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 12 }}>
        {SOLO_ITEMS.map((item) => {
          const solvedToday = item.dailyPrefix ? isDailySolvedToday(item.dailyPrefix) : false;

          return (
            <GlassCard
              key={item.id}
              interactive
              onClick={() => setActiveModule(item.id)}
              style={{
                padding: 18,
                display: 'grid',
                gap: 10,
                borderColor: solvedToday ? '#22c55e' : 'var(--accent)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ color: solvedToday ? '#22c55e' : 'var(--accent)' }}>{item.icon}</span>
                <span
                  className="bloomm-pill"
                  style={{
                    padding: '3px 9px',
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    background: solvedToday ? 'rgba(34, 197, 94, 0.18)' : 'var(--accent)',
                    color: solvedToday ? '#22c55e' : '#ffffff',
                    borderColor: solvedToday ? '#22c55e' : 'var(--accent)',
                  }}
                >
                  {solvedToday && <CheckCircle2 size={11} />}
                  {solvedToday ? 'SOLVED TODAY' : item.vibe}
                </span>
              </div>

              <div>
                <div style={{ fontWeight: 900, fontSize: '1rem' }}>{item.title}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                  {item.desc}
                </div>
              </div>

              <PillButton variant="primary" style={{ justifyContent: 'center', fontSize: '0.78rem' }}>
                {solvedToday ? 'Play Practice Mode' : item.id === 'focus-loft' ? 'Open Focus Loft' : 'Play Now'}
              </PillButton>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}