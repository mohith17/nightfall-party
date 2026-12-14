import { CheckCircle2, Skull, Vote } from 'lucide-react';
import { MafiaPhase, MafiaPlayerView } from '@nightfall/shared';
import { GlassCard } from '../../../ui/primitives/GlassCard';
import { TargetReticle } from '../../../ui/effects/TargetReticle';

interface MafiaPlayerGridProps {
  players: MafiaPlayerView[];
  phase: MafiaPhase;
  myId: string;
  selectedTargetId: string | null;
  nameOf: (id: string) => string;
  canTarget: (targetId: string, targetAlive: boolean) => boolean;
  onSelectTarget: (targetId: string) => void;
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
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: 10,
      }}
    >
      {players.map((p) => {
        const targetable = canTarget(p.id, p.isAlive);
        const isSelected = selectedTargetId === p.id;
        const displayName = p.name || nameOf(p.id);

        return (
          <GlassCard
            key={p.id}
            interactive={targetable}
            onClick={() => {
              if (targetable) onSelectTarget(p.id);
            }}
            style={{
              position: 'relative',
              padding: '14px 15px',
              opacity: p.isAlive ? 1 : 0.56,
              borderColor: isSelected
                ? 'var(--accent)'
                : targetable
                  ? 'rgba(224, 122, 143, 0.45)'
                  : 'var(--border-subtle)',
              background: isSelected ? 'var(--accent-soft)' : 'var(--bg-card)',
              transition: 'transform 140ms ease, border-color 160ms ease, background 160ms ease',
            }}
          >
            <TargetReticle active={targetable} locked={isSelected} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span style={{ fontWeight: 800, fontSize: '0.92rem' }}>
                {displayName} {p.id === myId ? '(You)' : ''}
              </span>
              {!p.isAlive && <Skull size={14} color="#fb7185" />}
              {p.isAlive && phase === 'DAY_VOTING' && p.hasVoted && (
                <CheckCircle2 size={14} color="#16a34a" />
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {p.leftGame ? 'Left Match' : p.isAlive ? 'Alive' : 'Eliminated'}
              </span>

              {p.role !== 'UNKNOWN' && (
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 900,
                    padding: '2px 7px',
                    borderRadius: 999,
                    background:
                      p.role === 'MAFIA'
                        ? 'rgba(225, 29, 72, 0.16)'
                        : p.role === 'DOCTOR'
                          ? 'rgba(16, 185, 129, 0.16)'
                          : p.role === 'DETECTIVE'
                            ? 'rgba(56, 189, 248, 0.16)'
                            : 'var(--bg-pill)',
                    color:
                      p.role === 'MAFIA'
                        ? '#fb7185'
                        : p.role === 'DOCTOR'
                          ? '#34d399'
                          : p.role === 'DETECTIVE'
                            ? '#38bdf8'
                            : 'var(--accent)',
                  }}
                >
                  {p.role}
                </span>
              )}
            </div>

            {phase === 'DAY_VOTING' && p.votesReceived > 0 && (
              <div style={{ marginTop: 7, fontSize: '0.74rem', fontWeight: 800, color: 'var(--accent)' }}>
                <Vote size={12} style={{ display: 'inline', marginRight: 4 }} />
                {p.votesReceived} vote{p.votesReceived > 1 ? 's' : ''}
              </div>
            )}

            {p.revealedWill && (
              <div
                style={{
                  marginTop: 7,
                  fontSize: '0.72rem',
                  fontStyle: 'italic',
                  color: 'var(--text-muted)',
                }}
              >
                “{p.revealedWill}”
              </div>
            )}
          </GlassCard>
        );
      })}
    </div>
  );
}