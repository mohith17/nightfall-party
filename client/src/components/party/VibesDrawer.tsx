import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, X } from 'lucide-react';
import { SoundCueId } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { MEME_SOUND_LIST } from '../../audio/memeSounds';
import { SPRING_TACTILE } from '../../ui/motion/presets';
import { PillButton } from '../../ui/primitives/PillButton';

const REACTIONS = ['🧢', '👀', '💀', '🚨', '👏', '🔥', '😂', '🤡'];

interface VibesDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function VibesDrawer({ open, onClose }: VibesDrawerProps) {
  const [activeCue, setActiveCue] = useState<SoundCueId | null>(null);

  const triggerMeme = (id: SoundCueId) => {
    socket.emit('party:sound', id);
    setActiveCue(id);
    window.setTimeout(() => {
      setActiveCue((curr) => (curr === id ? null : curr));
    }, 2500);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ y: 24, opacity: 0, scale: 0.97 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 20, opacity: 0, scale: 0.97 }}
          transition={SPRING_TACTILE}
          className="bloomm-card"
          style={{
            position: 'fixed',
            bottom: 'calc(var(--nightfall-dock-h, 118px) + 10px)',
            left: 12,
            right: 12,
            maxWidth: 440,
            margin: '0 auto',
            padding: '12px 14px',
            borderRadius: 18,
            display: 'grid',
            gap: 10,
            zIndex: 61,
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.18)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent)' }}>
              ✨ LIVE REACTIONS & MEME SOUNDBOARD
            </span>
            <PillButton onClick={onClose} style={{ padding: '3px 7px' }}>
              <X size={13} />
            </PillButton>
          </div>

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {REACTIONS.map((emoji) => (
              <PillButton
                key={emoji}
                onClick={() => socket.emit('party:react', emoji)}
                style={{ padding: '5px 9px', fontSize: '1rem' }}
              >
                {emoji}
              </PillButton>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {MEME_SOUND_LIST.map((s) => {
              const playing = activeCue === s.id;
              return (
                <PillButton
                  key={s.id}
                  active={playing}
                  onClick={() => triggerMeme(s.id)}
                  style={{
                    padding: '7px 11px',
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    justifyContent: 'center',
                  }}
                >
                  <Volume2 size={13} color={playing ? 'var(--accent)' : undefined} />
                  <span>{s.label}</span>
                </PillButton>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}