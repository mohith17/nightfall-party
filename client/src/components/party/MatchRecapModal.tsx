import { Award, X } from 'lucide-react';
import { MatchRecapPayload } from '@nightfall/shared';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

interface MatchRecapModalProps {
  recap: MatchRecapPayload | null;
  onClose: () => void;
}

export function MatchRecapModal({ recap, onClose }: MatchRecapModalProps) {
  return (
    <ModalShell open={Boolean(recap)} onClose={onClose} maxWidth={480} zIndex={80}>
      {recap && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent)', fontWeight: 800 }}>
              <Award size={18} /> MATCH RECAP & AWARDS
            </div>
            <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
              <X size={15} />
            </PillButton>
          </div>

          <h2 style={{ fontSize: '1.3rem', margin: 0 }}>{recap.headline}</h2>

          <div style={{ display: 'grid', gap: 8, maxHeight: '50vh', overflowY: 'auto' }}>
            {recap.players.map((rp) => (
              <div
                key={rp.playerId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '9px 12px',
                  borderRadius: 14,
                  background: 'var(--bg-pill)',
                  gap: 8,
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                    {rp.playerName}{' '}
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: 999,
                        marginLeft: 4,
                        background: rp.role === 'MAFIA' ? 'rgba(225, 29, 72, 0.16)' : 'var(--accent-soft)',
                        color: rp.role === 'MAFIA' ? '#e11d48' : 'var(--accent)',
                      }}
                    >
                      {rp.role}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {rp.speakingSeconds}s talked · {rp.susCount} sus tags
                  </div>
                </div>

                <span
                  className="bloomm-pill"
                  style={{ fontSize: '0.74rem', fontWeight: 800, whiteSpace: 'nowrap' }}
                >
                  {rp.awardBadge} {rp.awardTitle}
                </span>
              </div>
            ))}
          </div>

          <PillButton variant="primary" onClick={onClose} style={{ justifyContent: 'center' }}>
            Back to Lobby
          </PillButton>
        </>
      )}
    </ModalShell>
  );
}