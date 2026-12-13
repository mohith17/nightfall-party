import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { AvalonMissionRecord } from '@nightfall/shared';
import { GlassCard } from '../../../ui/primitives/GlassCard';

interface AvalonMissionTrackProps {
  missions: AvalonMissionRecord[];
  loyalistScore: number;
  saboteurScore: number;
  rejectedProposalStreak: number;
}

export function AvalonMissionTrack({
  missions,
  loyalistScore,
  saboteurScore,
  rejectedProposalStreak,
}: AvalonMissionTrackProps) {
  return (
    <GlassCard style={{ padding: '14px 18px', display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 10, fontSize: '0.8rem', fontWeight: 800 }}>
          <span style={{ color: '#38bdf8' }}>🛡️ LOYALISTS: {loyalistScore}/3</span>
          <span style={{ color: '#fb7185' }}>💥 SABOTEURS: {saboteurScore}/3</span>
        </div>
        <span className="bloomm-pill" style={{ fontSize: '0.72rem', padding: '3px 10px' }}>
          Rejected Proposals: {rejectedProposalStreak}/5
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
        {missions.map((m) => {
          const isSuccess = m.status === 'SUCCESS';
          const isFailed = m.status === 'SABOTAGED';
          const isActive = m.status === 'ACTIVE';

          return (
            <div
              key={m.missionNumber}
              style={{
                padding: '10px 6px',
                borderRadius: 14,
                textAlign: 'center',
                border: `1px solid ${
                  isSuccess
                    ? '#38bdf8'
                    : isFailed
                      ? '#fb7185'
                      : isActive
                        ? 'var(--accent)'
                        : 'var(--border-subtle)'
                }`,
                background: isSuccess
                  ? 'rgba(56, 189, 248, 0.14)'
                  : isFailed
                    ? 'rgba(251, 113, 133, 0.16)'
                    : isActive
                      ? 'var(--accent-soft)'
                      : 'var(--bg-pill)',
              }}
            >
              <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                M{m.missionNumber}
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 900, marginTop: 2 }}>
                {isSuccess ? (
                  <ShieldCheck size={18} color="#38bdf8" style={{ margin: '0 auto' }} />
                ) : isFailed ? (
                  <ShieldAlert size={18} color="#fb7185" style={{ margin: '0 auto' }} />
                ) : (
                  `${m.requiredSize}`
                )}
              </div>
              {m.requiresTwoFails && (
                <div style={{ fontSize: '0.6rem', fontWeight: 800, color: '#fb7185', marginTop: 2 }}>
                  2 FAILS
                </div>
              )}
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}