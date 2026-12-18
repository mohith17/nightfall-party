import { History, Trophy } from 'lucide-react';
import { MatchHistoryRow } from '../../auth/useAuthProfile';
import { GlassCard } from '../../ui/primitives/GlassCard';

interface MatchHistoryListProps {
  history: MatchHistoryRow[];
  signedIn: boolean;
}

export function MatchHistoryList({ history, signedIn }: MatchHistoryListProps) {
  return (
    <GlassCard style={{ padding: 18, display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent)' }}>
        <History size={15} /> RECENT MATCH HISTORY
      </div>

      {!signedIn ? (
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Sign in with Google above to automatically save every completed Mafia, Undercover, Council,
          and Vibe Dial match here.
        </div>
      ) : history.length === 0 ? (
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          No finished matches recorded yet — complete your first round to start your win streak!
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          {history.map((m) => (
            <div
              key={m.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 14,
                background: 'var(--bg-pill)',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{m.game_id.toUpperCase()}</span>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 900,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: m.won ? 'rgba(34, 197, 94, 0.18)' : 'rgba(251, 113, 133, 0.16)',
                      color: m.won ? '#22c55e' : '#fb7185',
                    }}
                  >
                    {m.won ? 'WIN' : 'LOSS'}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    as {m.role}
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Room {m.room_code} · {m.speaking_seconds}s talked ·{' '}
                  {new Date(m.played_at).toLocaleDateString()}
                </div>
              </div>

              <span className="bloomm-pill" style={{ padding: '4px 10px', fontSize: '0.73rem' }}>
                {m.award_badge || <Trophy size={12} />} {m.award_title}
              </span>
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
}