import { motion } from 'framer-motion';
import { Search, ShieldCheck, Siren, X } from 'lucide-react';
import { DetectiveCaseEntry } from '@nightfall/shared';
import { SPRING_TACTILE } from '../../../ui/motion/presets';
import { ModalShell } from '../../../ui/primitives/ModalShell';
import { PillButton } from '../../../ui/primitives/PillButton';

interface DetectiveDossierModalProps {
  report: DetectiveCaseEntry | null;
  onClose: () => void;
}

export function DetectiveDossierModal({ report, onClose }: DetectiveDossierModalProps) {
  if (!report) return null;

  const isMafia = report.isMafia;
  const stampColor = isMafia ? '#fb7185' : '#34d399';

  return (
    <ModalShell open={Boolean(report)} onClose={onClose} maxWidth={420} zIndex={88}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.74rem', fontWeight: 900, letterSpacing: 1, color: '#38bdf8' }}>
          <Search size={15} /> CLASSIFIED DOSSIER · ROUND {report.round}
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
          background: isMafia ? 'rgba(225, 29, 72, 0.12)' : 'rgba(16, 185, 129, 0.12)',
          textAlign: 'center',
          display: 'grid',
          gap: 10,
        }}
      >
        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)' }}>
          SUBJECT INVESTIGATED
        </div>
        <div style={{ fontSize: '1.45rem', fontWeight: 900 }}>{report.targetName}</div>

        <motion.div
          initial={{ scale: 1.5, rotate: -10, opacity: 0 }}
          animate={{ scale: 1, rotate: -3, opacity: 1 }}
          transition={SPRING_TACTILE}
          style={{
            margin: '4px auto 0',
            padding: '8px 18px',
            borderRadius: 12,
            border: `2px solid ${stampColor}`,
            color: stampColor,
            fontWeight: 900,
            fontSize: '1.05rem',
            letterSpacing: 1.2,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          {isMafia ? <Siren size={18} /> : <ShieldCheck size={18} />}
          {isMafia ? 'CRIMSON MAFIA MATCH' : 'VERIFIED INNOCENT'}
        </motion.div>
      </div>

      <PillButton variant="primary" onClick={onClose} style={{ justifyContent: 'center' }}>
        File Into Case Notes
      </PillButton>
    </ModalShell>
  );
}