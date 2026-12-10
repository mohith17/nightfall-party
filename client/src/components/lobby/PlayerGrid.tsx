import { motion } from 'framer-motion';
import { Crown, MicOff, Shield, UserX } from 'lucide-react';
import { Player } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';

const PASTEL_RING = ['#f4a2b8', '#a5b4fc', '#86efac', '#fcd34d', '#f9a8d4', '#93c5fd'];

interface PlayerGridProps {
  players: Player[];
  maxPlayers: number;
  myId: string;
  isHost: boolean;
  mySpeaking: boolean;
}

export function PlayerGrid({ players, maxPlayers, myId, isHost, mySpeaking }: PlayerGridProps) {
  const emptySlots = Math.max(0, maxPlayers - players.length);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 14 }}>
      {players.map((p, idx) => {
        const activeRing = p.id === myId && mySpeaking && !p.isMuted;
        return (
          <motion.div
            key={p.id}
            layout
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bloomm-card"
            style={{
              padding: 16,
              textAlign: 'center',
              position: 'relative',
              boxShadow: activeRing ? 'var(--glow-speaking)' : 'var(--shadow-card)',
            }}
          >
            {isHost && p.id !== myId && (
              <button
                title={`Kick ${p.name}`}
                onClick={() => socket.emit('room:kick', p.id)}
                className="bloomm-pill"
                style={{ position: 'absolute', top: 10, right: 10, padding: '4px 7px', color: '#fb7185' }}
              >
                <UserX size={13} />
              </button>
            )}

            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                margin: '0 auto 10px',
                background: PASTEL_RING[idx % PASTEL_RING.length],
                color: '#1f1b1b',
                fontWeight: 800,
                fontSize: '1.15rem',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {p.name.slice(0, 2).toUpperCase()}
            </div>

            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
              {p.name} {p.id === myId ? '(You)' : ''}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 8 }}>
              {p.isHost && (
                <span className="bloomm-pill" style={{ padding: '3px 9px', fontSize: '0.72rem' }}>
                  <Shield size={11} /> Host
                </span>
              )}
              {p.isConductor && (
                <span className="bloomm-pill" style={{ padding: '3px 9px', fontSize: '0.72rem', color: 'var(--accent)' }}>
                  <Crown size={11} /> Conductor
                </span>
              )}
              {p.isMuted && <MicOff size={14} color="var(--text-muted)" />}
            </div>
          </motion.div>
        );
      })}

      {Array.from({ length: emptySlots }).map((_, i) => (
        <div
          key={`empty-${i}`}
          style={{
            border: '1px dashed var(--border-subtle)',
            borderRadius: 24,
            padding: 16,
            display: 'grid',
            placeItems: 'center',
            color: 'var(--text-muted)',
            fontSize: '0.8rem',
            minHeight: 124,
          }}
        >
          Open Seat
        </div>
      ))}
    </div>
  );
}