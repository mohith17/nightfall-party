import { motion } from 'framer-motion';
import { ScrollText, ShieldCheck, Siren, Scale, X } from 'lucide-react';
import { ChronicleEntry } from '@nightfall/shared';
import { SPRING_TACTILE } from '../../../ui/motion/presets';
import { ModalShell } from '../../../ui/primitives/ModalShell';
import { PillButton } from '../../../ui/primitives/PillButton';

interface ChronicleStampModalProps {
  entry: ChronicleEntry | null;
  onClose: () => void;
}

export function ChronicleStampModal({ entry, onClose }: ChronicleStampModalProps) {
  if (!entry) return null;

  const stampColor =
    entry.tone === 'danger'
      ? '#fb7185'
      : entry.tone === 'safe'
        ? '#34d399'
        : '#f59e0b';

  return (
    <ModalShell open={Boolean(entry)} onClose={onClose} maxWidth={420} zIndex={88}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.74rem', fontWeight: 900, letterSpacing: 1, color: 'var(--accent)' }}>
          <ScrollText size={15} /> NIGHTFALL CHRONICLE · {entry.label.toUpperCase()}
        </div>
        <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
          <X size={14} />
        </PillButton>
      </div>

      <div
        style={{
          padding: 18,
          borderRadius: 18,
          border: `1px solid ${stampColor}`,
          background:
            entry.tone === 'danger'
              ? 'rgba(225, 29, 72, 0.12)'
              : entry.tone === 'safe'
                ? 'rgba(16, 185, 129, 0.12)'
                : 'rgba(245, 158, 11, 0.12)',
          textAlign: 'center',
          display: 'grid',
          gap: 12,
        }}
      >
        <motion.div
          initial={{ scale: 1.45, rotate: -9, opacity: 0 }}
          animate={{ scale: 1, rotate: -2, opacity: 1 }}
          transition={SPRING_TACTILE}
          style={{
            margin: '0 auto',
            padding: '7px 16px',
            borderRadius: 12,
            border: `2px solid ${stampColor}`,
            color: stampColor,
            fontWeight: 900,
            fontSize: '0.98rem',
            letterSpacing: 1.1,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
          }}
        >
          {entry.tone === 'danger' ? (
            <Siren size={17} />
          ) : entry.tone === 'safe' ? (
            <ShieldCheck size={17} />
          ) : (
            <Scale size={17} />
          )}
          {entry.stampText}
        </motion.div>

        <div style={{ fontSize: '0.92rem', fontWeight: 800, lineHeight: 1.45 }}>
          {entry.headline}
        </div>

        {entry.willText && (
          <div
            style={{
              padding: '9px 12px',
              borderRadius: 12,
              background: 'var(--bg-pill)',
              fontSize: '0.8rem',
              fontStyle: 'italic',
            }}
          >
            Last Will ({entry.willAuthor}): “{entry.willText}”
          </div>
        )}
      </div>

      <PillButton variant="primary" onClick={onClose} style={{ justifyContent: 'center' }}>
        Close Record
      </PillButton>
    </ModalShell>
  );
}