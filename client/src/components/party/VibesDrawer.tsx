import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, X } from 'lucide-react';
import { SoundCueId } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { SPRING_TACTILE } from '../../ui/motion/presets';
import { PillButton } from '../../ui/primitives/PillButton';

const REACTIONS = ['🧢', '👀', '💀', '🚨', '👏', '🔥', '😂', '🤡'];
const SOUNDS: { id: SoundCueId; label: string }[] = [
  { id: 'GAVEL', label: '🔨 Gavel' },
  { id: 'DRUM_ROLL', label: '🥁 Drum Roll' },
  { id: 'BASS_DROP', label: '🎵 Drama' },
  { id: 'CRICKETS', label: '🦗 Crickets' },
  { id: 'SAD_TROMBONE', label: '🎺 Wah-Wah' },
  { id: 'AIRHORN', label: '📢 Airhorn' },
  { id: 'BOING', label: '🦘 Boing' },
  { id: 'VINE_BOOM', label: '💥 Boom' },
];

interface VibesDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function VibesDrawer({ open, onClose }: VibesDrawerProps) {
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
              ✨ LIVE REACTIONS & SOUNDBOARD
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

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {SOUNDS.map((s) => (
              <PillButton
                key={s.id}
                onClick={() => socket.emit('party:sound', s.id)}
                style={{ padding: '5px 10px', fontSize: '0.73rem', fontWeight: 700 }}
              >
                <Volume2 size={12} /> {s.label}
              </PillButton>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}