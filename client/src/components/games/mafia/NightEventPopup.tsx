import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, ShieldPlus, Skull, Sunrise } from 'lucide-react';
import { MafiaPhase, NightEventNotice } from '@nightfall/shared';
import { SPRING_GENTLE } from '../../../ui/motion/presets';

interface NightEventPopupProps {
  notice: NightEventNotice | null;
  phase: MafiaPhase;
}

export function NightEventPopup({ notice, phase }: NightEventPopupProps) {
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [openedInPhase, setOpenedInPhase] = useState<MafiaPhase>(phase);

  useEffect(() => {
    if (!notice) return;
    setOpenedInPhase(phase);
    const timer = window.setTimeout(() => {
      setDismissedIds((prev) => (prev.includes(notice.id) ? prev : [...prev, notice.id]));
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [notice?.id]);

  // Immediately dismiss if the game moved on to a different phase than when this notice appeared
  if (!notice || dismissedIds.includes(notice.id) || phase !== openedInPhase) {
    return null;
  }

  const toneColor =
    notice.tone === 'mafia'
      ? '#fb7185'
      : notice.tone === 'doctor'
        ? '#34d399'
        : notice.tone === 'detective'
          ? '#38bdf8'
          : '#f59e0b';

  return (
    <motion.div
      key={notice.id}
      initial={{ y: -28, scale: 0.94, opacity: 0 }}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      transition={SPRING_GENTLE}
      className="bloomm-card"
      style={{
        position: 'fixed',
        top: 18,
        left: 14,
        right: 14,
        maxWidth: 440,
        margin: '0 auto',
        padding: '14px 18px',
        zIndex: 95,
        pointerEvents: 'none',
        borderColor: toneColor,
        boxShadow: '0 16px 36px rgba(0, 0, 0, 0.32)',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 12,
            background: 'var(--bg-pill)',
            color: toneColor,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          {notice.tone === 'mafia' ? (
            <Skull size={18} />
          ) : notice.tone === 'doctor' ? (
            <ShieldPlus size={18} />
          ) : notice.tone === 'detective' ? (
            <Search size={18} />
          ) : (
            <Sunrise size={18} />
          )}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 900, letterSpacing: 0.8, color: toneColor }}>
            {notice.title}
          </div>
          <div style={{ fontSize: '0.86rem', fontWeight: 800, marginTop: 2 }}>
            {notice.message}
          </div>
        </div>
      </div>

      <div style={{ height: 3, borderRadius: 999, background: 'var(--bg-pill)', marginTop: 10, overflow: 'hidden' }}>
        <motion.div
          initial={{ width: '100%' }}
          animate={{ width: '0%' }}
          transition={{ duration: 3, ease: 'linear' }}
          style={{ height: '100%', background: toneColor }}
        />
      </div>
    </motion.div>
  );
}