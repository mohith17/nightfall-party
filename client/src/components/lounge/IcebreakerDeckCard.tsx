import { useState } from 'react';
import { motion } from 'framer-motion';
import { Coffee, Flame, Shuffle, Sparkles } from 'lucide-react';
import { IcebreakerCard, IcebreakerMood } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { SPRING_TACTILE } from '../../ui/motion/presets';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

interface IcebreakerDeckCardProps {
  card: IcebreakerCard | null;
}

const MOODS: { id: IcebreakerMood; label: string; color: string; icon: JSX.Element }[] = [
  { id: 'CHILL', label: 'Chill', color: '#38bdf8', icon: <Coffee size={13} /> },
  { id: 'SPICY', label: 'Spicy', color: '#f59e0b', icon: <Sparkles size={13} /> },
  { id: 'CHAOS', label: 'Chaos', color: '#fb7185', icon: <Flame size={13} /> },
];

export function IcebreakerDeckCard({ card }: IcebreakerDeckCardProps) {
  const [selectedMood, setSelectedMood] = useState<IcebreakerMood>(card?.mood ?? 'CHILL');
  const activeMoodMeta = MOODS.find((m) => m.id === (card?.mood ?? selectedMood)) ?? MOODS[0];

  return (
    <GlassCard style={{ padding: 16, display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: 'var(--accent)' }}>
          🃏 LATE-NIGHT ICEBREAKER DECK
        </span>

        <div style={{ display: 'flex', gap: 5 }}>
          {MOODS.map((m) => (
            <PillButton
              key={m.id}
              active={selectedMood === m.id}
              onClick={() => setSelectedMood(m.id)}
              style={{
                padding: '4px 10px',
                fontSize: '0.72rem',
                borderColor: selectedMood === m.id ? m.color : 'var(--border-subtle)',
                color: selectedMood === m.id ? m.color : 'var(--text-primary)',
              }}
            >
              {m.icon} {m.label}
            </PillButton>
          ))}
        </div>
      </div>

      {/* Animated Prompt Card */}
      <motion.div
        key={card?.id ?? 'empty'}
        initial={{ rotateX: -14, opacity: 0, y: 8 }}
        animate={{ rotateX: 0, opacity: 1, y: 0 }}
        transition={SPRING_TACTILE}
        style={{
          padding: '18px 16px',
          borderRadius: 18,
          background: 'var(--bg-pill)',
          border: `1px solid ${card ? activeMoodMeta.color : 'var(--border-subtle)'}`,
          textAlign: 'center',
          display: 'grid',
          gap: 6,
        }}
      >
        {card ? (
          <>
            <div style={{ fontSize: '0.68rem', fontWeight: 900, letterSpacing: 1, color: activeMoodMeta.color }}>
              {card.mood} CARD · DRAWN BY {card.drawnBy.toUpperCase()}
            </div>
            <div style={{ fontSize: '1.02rem', fontWeight: 800, lineHeight: 1.45 }}>
              “{card.prompt}”
            </div>
          </>
        ) : (
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Awkward silence? Pick a mood above and tap <strong>Draw Card</strong> to spark the voice call!
          </div>
        )}
      </motion.div>

      <PillButton
        variant="primary"
        onClick={() => socket.emit('lounge:drawIcebreaker', selectedMood)}
        style={{ justifyContent: 'center', fontSize: '0.8rem' }}
      >
        <Shuffle size={14} /> Draw {selectedMood.charAt(0) + selectedMood.slice(1).toLowerCase()} Card
      </PillButton>
    </GlassCard>
  );
}