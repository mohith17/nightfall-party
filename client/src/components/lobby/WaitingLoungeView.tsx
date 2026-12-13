import { Clock, Headphones, LogOut, Sparkles } from 'lucide-react';
import { GamePhaseSnapshot, RoomState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { saveActiveRoom } from '../../socket/playerSession';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

interface WaitingLoungeViewProps {
  room: RoomState;
  phase: GamePhaseSnapshot | null;
  myId: string;
  onExitRoom: () => void;
}

const GAME_LABELS: Record<string, string> = {
  mafia: 'Nightfall: Mafia',
  undercover: 'Undercover: Word Bluff',
  avalon: 'Secret Council',
  wavelength: 'Vibe Dial',
};

export function WaitingLoungeView({ room, phase, myId, onExitRoom }: WaitingLoungeViewProps) {
  const me = room.players.find((p) => p.id === myId);
  const activePlayers = room.players.filter((p) => !p.inWaitingLounge);
  const waitingPlayers = room.players.filter((p) => p.inWaitingLounge);

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', padding: '18px 14px', display: 'grid', gap: 12 }}>
      <GlassCard
        style={{
          padding: '16px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--accent)', letterSpacing: 0.6 }}>
            ROOM {room.code} · WAITING LOUNGE
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 900, marginTop: 2 }}>
            {GAME_LABELS[room.gameId] ?? room.gameId} in Progress
          </div>
        </div>

        <PillButton
          onClick={() => {
            saveActiveRoom('', me?.name ?? '');
            socket.emit('room:leave');
            onExitRoom();
          }}
          style={{ padding: '6px 12px', fontSize: '0.76rem', color: '#e11d48' }}
        >
          <LogOut size={14} /> Exit Room
        </PillButton>
      </GlassCard>

      <GlassCard
        style={{
          padding: 18,
          borderColor: 'var(--accent)',
          background: 'var(--accent-soft)',
          display: 'grid',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: 'var(--accent)' }}>
          <Headphones size={18} /> Listen-Only Spectator Lounge
        </div>
        <p style={{ fontSize: '0.84rem', lineHeight: 1.5, margin: 0 }}>
          A round is currently live{phase ? ` (${phase.phaseName.replaceAll('_', ' ')})` : ''}. Your mic is muted so nothing gets spoiled—<strong>you will automatically join the lobby as soon as this round finishes!</strong>
        </p>
        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={13} /> Tip: Open <strong>Audio</strong> in the bottom dock to test your mic &amp; headset while you wait.
        </div>
      </GlassCard>

      <GlassCard style={{ padding: 16, display: 'grid', gap: 10 }}>
        <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-muted)' }}>
          IN CURRENT MATCH ({activePlayers.length})
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {activePlayers.map((p) => (
            <span key={p.id} className="bloomm-pill" style={{ padding: '5px 11px', fontSize: '0.78rem' }}>
              {p.name}
            </span>
          ))}
        </div>

        {waitingPlayers.length > 0 && (
          <>
            <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-muted)', marginTop: 6 }}>
              <Clock size={12} style={{ display: 'inline', marginRight: 4 }} />
              NEXT UP IN WAITING LOUNGE ({waitingPlayers.length})
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {waitingPlayers.map((p) => (
                <span
                  key={p.id}
                  className="bloomm-pill"
                  style={{
                    padding: '5px 11px',
                    fontSize: '0.78rem',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                  }}
                >
                  {p.name} {p.id === myId ? '(You)' : ''}
                </span>
              ))}
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
}