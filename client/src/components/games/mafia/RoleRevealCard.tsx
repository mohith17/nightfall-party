import { useState } from 'react';
import { Crown, Eye, HeartPulse, Search, Skull, Sparkles, Users } from 'lucide-react';
import { MafiaRole } from '@nightfall/shared';
import { FlipSecretCard } from '../../../ui/effects/FlipSecretCard';
import { DotMatrixText } from '../../../ui/effects/DotMatrixText';

interface RoleRevealCardProps {
  role: MafiaRole | 'CONDUCTOR' | string;
}

const ROLE_META: Record<
  string,
  { label: string; color: string; desc: string; icon: JSX.Element }
> = {
  MAFIA: {
    label: 'Mafia',
    color: '#fb7185',
    desc: 'Eliminate a town member each night. Blend in during daytime debates.',
    icon: <Skull size={21} />,
  },
  DOCTOR: {
    label: 'Doctor',
    color: '#34d399',
    desc: 'Choose one person (including yourself) to protect from elimination every night.',
    icon: <HeartPulse size={21} />,
  },
  DETECTIVE: {
    label: 'Detective',
    color: '#38bdf8',
    desc: 'Investigate one player each night to uncover if they are Mafia.',
    icon: <Search size={21} />,
  },
  JESTER: {
    label: 'Secret Jester',
    color: '#f59e0b',
    desc: 'Act suspicious and trick the town into voting you out to win instantly!',
    icon: <Sparkles size={21} />,
  },
  CONDUCTOR: {
    label: 'Game Conductor',
    color: '#a78bfa',
    desc: 'You narrate the round, pace phases, and whisper to night factions.',
    icon: <Crown size={21} />,
  },
  CIVILIAN: {
    label: 'Civilian',
    color: 'var(--accent)',
    desc: 'Observe voice clues, debate carefully, and vote out the Mafia.',
    icon: <Users size={21} />,
  },
};

export function RoleRevealCard({ role }: RoleRevealCardProps) {
  const [hidden, setHidden] = useState(false);
  const meta = ROLE_META[role] ?? ROLE_META.CIVILIAN;

  return (
    <FlipSecretCard
      isHidden={hidden}
      onToggleHide={() => setHidden((v) => !v)}
      accentColor={meta.color}
      backTitle="SECRET IDENTITY SEALED"
      backSubtitle="Tap Peek to flip your role card"
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            background: 'var(--bg-pill)',
            color: meta.color,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          {meta.icon ?? <Eye size={21} />}
        </div>
        <div>
          <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', letterSpacing: 0.8 }}>
            YOUR SECRET IDENTITY
          </div>
          <div style={{ fontSize: '1.3rem', fontWeight: 900, color: meta.color, marginTop: 1 }}>
            <DotMatrixText text={meta.label} triggerKey={`${role}-${hidden}`} />
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
            {meta.desc}
          </div>
        </div>
      </div>
    </FlipSecretCard>
  );
}