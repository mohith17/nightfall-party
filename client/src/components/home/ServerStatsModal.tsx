import { Activity, DoorOpen, RefreshCw, Users, X } from 'lucide-react';
import { ServerStatsPayload } from '@nightfall/shared';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

interface ServerStatsModalProps {
  open: boolean;
  connected: boolean;
  loading: boolean;
  stats: ServerStatsPayload | null;
  onRefresh: () => void;
  onClose: () => void;
}

export function ServerStatsModal({
  open,
  connected,
  loading,
  stats,
  onRefresh,
  onClose,
}: ServerStatsModalProps) {
  return (
    <ModalShell open={open} onClose={onClose} maxWidth={420} zIndex={85}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: 'var(--accent)' }}>
          <Activity size={18} /> LIVE ARENA TELEMETRY
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <PillButton
            onClick={onRefresh}
            disabled={!connected || loading}
            title="Refresh live counts"
            style={{ padding: '4px 9px', fontSize: '0.72rem' }}
          >
            <RefreshCw
              size={13}
              style={{ animation: loading ? 'spin 0.8s linear infinite' : 'none' }}
            />
          </PillButton>
          <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
            <X size={15} />
          </PillButton>
        </div>
      </div>

      {!connected ? (
        <div
          style={{
            padding: 14,
            borderRadius: 14,
            background: 'rgba(251, 113, 133, 0.14)',
            color: '#e11d48',
            fontSize: '0.82rem',
            fontWeight: 700,
          }}
        >
          Server is waking up from sleep. Live room and player counts will appear as soon as it connects.
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div
              style={{
                padding: 14,
                borderRadius: 16,
                background: 'var(--accent-soft)',
                border: '1px solid var(--accent)',
                textAlign: 'center',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--accent)', marginBottom: 4 }}>
                <DoorOpen size={20} />
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 900, lineHeight: 1.1 }}>
                {stats?.activeRooms ?? 0}
              </div>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-muted)', marginTop: 4 }}>
                ACTIVE ROOMS
              </div>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 16,
                background: 'rgba(22, 163, 74, 0.12)',
                border: '1px solid rgba(22, 163, 74, 0.35)',
                textAlign: 'center',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'center', color: '#16a34a', marginBottom: 4 }}>
                <Users size={20} />
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 900, lineHeight: 1.1 }}>
                {stats?.totalPlayers ?? 0}
              </div>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-muted)', marginTop: 4 }}>
                PLAYERS IN GAMES
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              LIVE BREAKDOWN BY MODE
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: 12,
                background: 'var(--bg-pill)',
                fontSize: '0.8rem',
                fontWeight: 700,
              }}
            >
              <span>🌙 Nightfall: Mafia</span>
              <span>
                {stats?.byGame.mafia?.rooms ?? 0} rooms · {stats?.byGame.mafia?.players ?? 0} players
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: 12,
                background: 'var(--bg-pill)',
                fontSize: '0.8rem',
                fontWeight: 700,
              }}
            >
              <span>🕵️ Undercover: Word Bluff</span>
              <span>
                {stats?.byGame.undercover?.rooms ?? 0} rooms · {stats?.byGame.undercover?.players ?? 0} players
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.75rem',
              color: 'var(--text-muted)',
              paddingTop: 4,
            }}
          >
            <span>Browsers on site: {stats?.connectedDevices ?? 1}</span>
            <span style={{ color: stats?.livekitEnabled ? '#16a34a' : '#fb7185', fontWeight: 800 }}>
              {stats?.livekitEnabled ? '● LiveKit SFU Online' : '● Voice SFU Offline'}
            </span>
          </div>
        </>
      )}

      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>
        Room codes stay hidden so private friend lobbies stay invite-only.
      </div>
    </ModalShell>
  );
}