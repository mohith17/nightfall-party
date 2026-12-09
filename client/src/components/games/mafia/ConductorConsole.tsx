import { ArrowRight, Crown, Radio } from 'lucide-react';
import { ConductorWhisperChannel } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';

const CHANNELS: { id: ConductorWhisperChannel; label: string }[] = [
  { id: 'ALL', label: 'Town (All Alive)' },
  { id: 'MAFIA', label: 'Mafia Only' },
  { id: 'DOCTOR', label: 'Doctor Only' },
  { id: 'DETECTIVE', label: 'Detective Only' },
];

export function ConductorConsole({ activeChannel }: { activeChannel: ConductorWhisperChannel }) {
  const setChannel = (channel: ConductorWhisperChannel) => {
    socket.emit('game:action', { type: 'CONDUCTOR_WHISPER', channel });
  };

  return (
    <div
      className="bloomm-card"
      style={{
        padding: 18,
        marginBottom: 18,
        borderColor: 'var(--accent)',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--accent)', fontWeight: 800, fontSize: '0.82rem' }}>
          <Crown size={15} /> CONDUCTOR VOICE ROUTING
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          {CHANNELS.map((ch) => (
            <button
              key={ch.id}
              onClick={() => setChannel(ch.id)}
              className="bloomm-pill"
              style={{
                background: activeChannel === ch.id ? 'var(--accent)' : 'var(--bg-pill)',
                color: activeChannel === ch.id ? 'var(--accent-contrast)' : 'var(--text-primary)',
              }}
            >
              <Radio size={13} /> {ch.label}
            </button>
          ))}
        </div>
      </div>

      <button onClick={() => socket.emit('conductor:advancePhase')} className="bloomm-btn-primary">
        Advance Phase <ArrowRight size={16} />
      </button>
    </div>
  );
}