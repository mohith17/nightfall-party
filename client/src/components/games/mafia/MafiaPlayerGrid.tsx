import { motion } from 'framer-motion';
import { Check, CheckCircle2, Skull, Vote } from 'lucide-react';
import { MafiaPhase, MafiaPlayerView } from '@nightfall/shared';
import { SPRING_TACTILE, STAGGER_ITEM, STAGGER_LIST } from '../../../ui/motion/presets';
import { PillButton } from '../../../ui/primitives/PillButton';

interface MafiaPlayerGridProps {
  players: MafiaPlayerView[];
  phase: MafiaPhase;
  myId: string;
  selectedTargetId: string | null;
  nameOf: (id: string) => string;
  canTarget: (targetId: string, targetAlive: boolean) => boolean;
  onSelectTarget: (targetId: string) => void;
}

function getRoleBadgeStyle(role: string) {
  if (role === 'MAFIA') {
    return { bg: 'rgba(225, 29, 72, 0.16)', fg: '#fb7185' };
  }
  if (role === 'DOCTOR') {
    return { bg: 'rgba(16, 185, 129, 0.16)', fg: '#34d399' };
  }
  if (role === 'DETECTIVE') {
    return { bg: 'rgba(56, 189, 248, 0.16)', fg: '#38bdf8' };
  }
  if (role === 'JESTER') {
    return { bg: 'rgba(245, 158, 11, 0.18)', fg: '#fbbf24' };
  }
  return { bg: 'var(--bg-pill)', fg: 'var(--text-muted)' };
}

export function MafiaPlayerGrid({
  players,
  phase,
  myId,
  selectedTargetId,
  nameOf,
  canTarget,
  onSelectTarget,
}: MafiaPlayerGridProps) {
  return (
    <motion.div
      variants={STAGGER_LIST}
      initial="hidden"
      animate="visible"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
        gap: 14,
      }}
    >
      {players.map((p) => {
        const actionAllowed = canTarget(p.id, p.isAlive);
        const isSelected = selectedTargetId === p.id;
        const roleStyle = getRoleBadgeStyle(p.role);

        return (
          <motion.div
            key={p.id}
            layout
            variants={STAGGER_ITEM}
            whileHover={actionAllowed ? { y: -3 } : undefined}
            transition={SPRING_TACTILE}
            className="bloomm-card"
            style={{
              padding: 16,
              opacity: p.isAlive ? 1 : 0.62,
              borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
              boxShadow: isSelected
                ? '0 0 0 2px var(--accent), var(--shadow-card)'
                : undefined,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontWeight: 800,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {nameOf(p.id)} {p.id === myId ? '(You)' : ''}
                </span>
                {!p.isAlive && <Skull size={15} color="var(--text-muted)" />}
                {phase === 'DAY_VOTING' && p.isAlive && p.hasVoted && (
                  <span title="Voted" style={{ color: '#4ade80', display: 'inline-flex' }}>
                    <Check size={15} />
                  </span>
                )}
              </div>

              <div style={{ marginTop: 6 }}>
                {p.role === 'UNKNOWN' ? (
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {p.isAlive ? 'Alive' : 'Eliminated'}
                  </span>
                ) : (
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '2px 9px',
                      borderRadius: 999,
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      background: roleStyle.bg,
                      color: roleStyle.fg,
                    }}
                  >
                    {p.role}
                  </span>
                )}
              </div>

              {p.revealedWill && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '6px 9px',
                    borderRadius: 10,
                    background: 'var(--bg-pill)',
                    fontSize: '0.75rem',
                    fontStyle: 'italic',
                    lineHeight: 1.35,
                  }}
                >
                  “{p.revealedWill}”
                </div>
              )}
            </div>

            {phase === 'DAY_VOTING' && p.votesReceived > 0 && (
              <span className="bloomm-pill" style={{ width: 'fit-content', fontSize: '0.75rem', padding: '4px 10px' }}>
                <Vote size={12} color="var(--accent)" /> {p.votesReceived}{' '}
                {p.votesReceived === 1 ? 'vote' : 'votes'}
              </span>
            )}

            {actionAllowed && (
              <PillButton
                variant={isSelected ? 'primary' : 'pill'}
                onClick={() => onSelectTarget(p.id)}
                style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
              >
                <CheckCircle2 size={14} /> {isSelected ? 'Selected' : 'Select'}
              </PillButton>
            )}
          </motion.div>
        );
      })}
    </motion.div>
  );
}