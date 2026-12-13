import { motion } from 'framer-motion';
import { AlertTriangle, FileText, FolderOpen, Search } from 'lucide-react';
import { DetectiveCaseEntry, MafiaClientView } from '@nightfall/shared';
import { SPRING_GENTLE } from '../../../ui/motion/presets';
import { GlassCard } from '../../../ui/primitives/GlassCard';

interface MafiaAlertsAndLogProps {
  view: MafiaClientView;
  onReopenDossier: (entry: DetectiveCaseEntry) => void;
}

function parseHeadline(raw: string | null): { text: string; tone: 'danger' | 'safe' | 'neutral' } | null {
  if (!raw) return null;
  if (raw === 'DOCTOR_SAVED') {
    return {
      text: '🩺 MIRACLE SAVE! Mafia attacked last night, but the Doctor saved their target!',
      tone: 'safe',
    };
  }
  if (raw === 'PEACEFUL_NIGHT') {
    return {
      text: '🌅 Dawn breaks — Mafia held their fire last night. Nobody was eliminated.',
      tone: 'safe',
    };
  }
  if (raw === 'NO_CONSENSUS') {
    return {
      text: '⚖️ The town could not agree on a vote today — nobody was eliminated.',
      tone: 'neutral',
    };
  }
  if (raw.startsWith('ELIMINATED:')) {
    const [, , name, role] = raw.split(':');
    return {
      text: `💀 ${name} was eliminated during the night — they were a ${role}!`,
      tone: 'danger',
    };
  }
  if (raw.startsWith('VOTED_OUT:')) {
    const [, , name, role] = raw.split(':');
    return {
      text: `⚖️ ${name} was voted out by the town — they were a ${role}!`,
      tone: 'danger',
    };
  }
  if (raw.startsWith('LEFT_WIN:')) {
    const [, winner, name, role] = raw.split(':');
    return {
      text:
        winner === 'TOWN'
          ? `🚪 ${name} (${role}) left the match — no Mafia remain! TOWN WINS!`
          : `🚪 ${name} (${role}) left the match — Mafia now outnumbers Town! MAFIA WINS!`,
      tone: winner === 'TOWN' ? 'safe' : 'danger',
    };
  }
  if (raw.startsWith('LEFT_GAME:')) {
    const [, , name, role] = raw.split(':');
    return {
      text: `🚪 ${name} left the match — their secret role was ${role}!`,
      tone: 'danger',
    };
  }
  return { text: raw, tone: 'neutral' };
}

export function MafiaAlertsAndLog({ view, onReopenDossier }: MafiaAlertsAndLogProps) {
  const parsed = parseHeadline(view.morningHeadline);

  return (
    <>
      {view.nightStatusAlert && view.phase.startsWith('NIGHT_') && (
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

      {parsed && (
        <motion.div
          key={parsed.text}
          initial={{ y: -8, scale: 0.98, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          transition={SPRING_GENTLE}
          className="bloomm-card"
          style={{
            padding: '14px 18px',
            marginBottom: 14,
            borderColor:
              parsed.tone === 'danger'
                ? '#fb7185'
                : parsed.tone === 'safe'
                  ? '#34d399'
                  : 'var(--accent)',
            background:
              parsed.tone === 'danger'
                ? 'rgba(225, 29, 72, 0.14)'
                : parsed.tone === 'safe'
                  ? 'rgba(16, 185, 129, 0.14)'
                  : 'var(--accent-soft)',
            fontWeight: 800,
            fontSize: '0.9rem',
          }}
        >
          {parsed.text}
        </motion.div>
      )}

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
                  padding: '5px 11px',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  borderColor: entry.isMafia ? '#fb7185' : '#34d399',
                  color: entry.isMafia ? '#fb7185' : '#34d399',
                }}
              >
                <Search size={12} /> R{entry.round}: {entry.targetName} →{' '}
                {entry.isMafia ? 'MAFIA' : 'CLEAN'}
              </button>
            ))}
          </div>
        </GlassCard>
      )}
    </>
  );
}