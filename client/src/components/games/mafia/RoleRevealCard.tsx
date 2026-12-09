import { useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, Eye, EyeOff, HeartPulse, Search, Shield, Skull } from 'lucide-react';
import { MafiaRole } from '@nightfall/shared';

const ROLE_META: Record<
  MafiaRole | 'CONDUCTOR',
  { title: string; color: string; desc: string; icon: JSX.Element }
> = {
  MAFIA: {
    title: 'Mafia',
    color: '#fb7185',
    desc: 'Eliminate a town member each night. Blend in during daytime debates.',
    icon: <Skull size={26} />,
  },
  DOCTOR: {
    title: 'Doctor',
    color: '#4ade80',
    desc: 'Choose one person to protect from elimination every night.',
    icon: <HeartPulse size={26} />,
  },
  DETECTIVE: {
    title: 'Detective',
    color: '#38bdf8',
    desc: 'Investigate one player each night to uncover if they are Mafia.',
    icon: <Search size={26} />,
  },
  CIVILIAN: {
    title: 'Civilian',
    color: '#fbbf24',
    desc: 'Listen closely to voice debates and vote out the Mafia.',
    icon: <Shield size={26} />,
  },
  CONDUCTOR: {
    title: 'Game Conductor',
    color: 'var(--accent)',
    desc: 'You see all roles, control phase transitions, and whisper to night factions.',
    icon: <Crown size={26} />,
  },
};

export function RoleRevealCard({ role }: { role: MafiaRole | 'CONDUCTOR' }) {
  const [revealed, setRevealed] = useState(true);
  const meta = ROLE_META[role];

  return (
    <motion.div
      onClick={() => setRevealed((r) => !r)}
      animate={{ rotateY: revealed ? 0 : 180 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      className="bloomm-card"
      style={{
        padding: '18px 22px',
        cursor: 'pointer',
        userSelect: 'none',
        borderColor: revealed ? meta.color : 'var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
      }}
    >
      {revealed ? (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 16,
                background: 'var(--bg-pill)',
                color: meta.color,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {meta.icon}
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                YOUR SECRET IDENTITY
              </div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: meta.color }}>{meta.title}</div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 2 }}>{meta.desc}</div>
            </div>
          </div>
          <span className="bloomm-pill">
            <EyeOff size={14} /> Hide
          </span>
        </>
      ) : (
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            transform: 'rotateY(180deg)',
          }}
        >
          <span style={{ fontWeight: 700, color: 'var(--text-muted)' }}>Identity Hidden</span>
          <span className="bloomm-pill">
            <Eye size={14} /> Tap to Peek
          </span>
        </div>
      )}
    </motion.div>
  );
}