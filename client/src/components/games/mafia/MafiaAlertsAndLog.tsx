import { motion } from 'framer-motion';
import { AlertTriangle, FileText, FolderOpen, ScrollText, Search } from 'lucide-react';
import { ChronicleEntry, DetectiveCaseEntry, MafiaClientView } from '@nightfall/shared';
import { SPRING_GENTLE } from '../../../ui/motion/presets';
import { GlassCard } from '../../../ui/primitives/GlassCard';

interface MafiaAlertsAndLogProps {
  view: MafiaClientView;
  onReopenDossier: (entry: DetectiveCaseEntry) => void;
  onOpenChronicle: (entry: ChronicleEntry) => void;
}

export function MafiaAlertsAndLog({
  view,
  onReopenDossier,
  onOpenChronicle,
}: MafiaAlertsAndLogProps) {
  const showLiveAlert =
    view.nightStatusAlert &&
    (view.phase.startsWith('NIGHT_') || view.phase === 'LAST_WILL');

  return (
    <>
      {/* Live Night / Last Will Status Banner */}
      {showLiveAlert && (
        <motion.div
          key={view.nightStatusAlert}
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={SPRING_GENTLE}
          className="bloomm-card"
          style={{
            padding: '13px 18px',
            marginBottom: 14,
            borderColor: 'var(--accent)',
            background: 'var(--accent-soft)',
            fontWeight: 800,
            fontSize: '0.88rem',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <AlertTriangle size={17} color="var(--accent)" />
          <span>{view.nightStatusAlert}</span>
        </motion.div>
      )}

      {/* Active Tombstone Last Will (stays visible until voting finishes) */}
      {view.latestTombstone && (
        <GlassCard
          style={{
            padding: '13px 18px',
            marginBottom: 14,
            borderColor: 'var(--accent)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <FileText size={19} color="var(--accent)" />
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--accent)' }}>
              LAST WILL OF {view.latestTombstone.playerName.toUpperCase()}
            </div>
            <div style={{ fontStyle: 'italic', marginTop: 2 }}>“{view.latestTombstone.will}”</div>
          </div>
        </GlassCard>
      )}

      {/* Nightfall Chronicle: Timestamped Daily/Nightly Stamps */}
      {view.chronicleHistory.length > 0 && (
        <GlassCard style={{ padding: '12px 16px', marginBottom: 14, display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.73rem', fontWeight: 800, color: 'var(--accent)' }}>
            <ScrollText size={14} /> NIGHTFALL CHRONICLE (TAP TO VIEW STAMP)
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {view.chronicleHistory.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenChronicle(item)}
                className="bloomm-pill"
                style={{
                  padding: '5px 12px',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                }}
              >
                <ScrollText size={12} color="var(--accent)" /> {item.label}
              </button>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Classified Detective Case File (Shows R1: Name — tap to open stamp) */}
      {view.detectiveHistory.length > 0 && (
        <GlassCard style={{ padding: '12px 16px', marginBottom: 14, display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.73rem', fontWeight: 800, color: '#38bdf8' }}>
            <FolderOpen size={14} /> DETECTIVE CASE FILE (TAP TO VIEW STAMP)
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {view.detectiveHistory.map((entry) => (
              <button
                key={`${entry.round}-${entry.targetId}`}
                type="button"
                onClick={() => onReopenDossier(entry)}
                className="bloomm-pill"
                style={{
                  padding: '5px 12px',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  borderColor: 'rgba(56, 189, 248, 0.45)',
                  color: '#38bdf8',
                }}
              >
                <Search size={12} /> R{entry.round}: {entry.targetName}
              </button>
            ))}
          </div>
        </GlassCard>
      )}
    </>
  );
}