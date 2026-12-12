import { motion } from 'framer-motion';
import { Crown, MicOff, Shield, UserX } from 'lucide-react';
import { Player } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { STAGGER_ITEM, STAGGER_LIST } from '../../ui/motion/presets';

const AVATAR_COLORS = [
  { bg: 'rgba(244, 63, 94, 0.2)', fg: '#be123c' },
  { bg: 'rgba(99, 102, 241, 0.2)', fg: '#4338ca' },
  { bg: 'rgba(16, 185, 129, 0.2)', fg: '#047857' },
  { bg: 'rgba(245, 158, 11, 0.22)', fg: '#b45309' },
  { bg: 'rgba(168, 85, 247, 0.2)', fg: '#7e22ce' },
];

function getAvatarStyle(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

interface PlayerRosterGridProps {
  players: Player[];
  maxPlayers: number;
  myId: string;
  amIHost: boolean;
  mySpeaking: boolean;
}

export function PlayerRosterGrid({
  players,
  maxPlayers,
  myId,
  amIHost,
  mySpeaking,
}: PlayerRosterGridProps) {
  const emptyPreviewCount = Math.min(3, Math.max(0, maxPlayers - players.length));
  const seatSlots: (Player | null)[] = [
    ...players,
    ...Array.from({ length: emptyPreviewCount }, () => null),
  ];

  return (
    <motion.div
      variants={STAGGER_LIST}
      initial="hidden"
      animate="visible"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))',
        gap: 10,
      }}
    >
      {seatSlots.map((player, idx) => {
        if (!player) {
          return (
            <div
              key={`empty-${idx}`}
              style={{
                minHeight: 108,
                borderRadius: 18,
                border: '1px dashed var(--border-subtle)',
                display: 'grid',
                placeItems: 'center',
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
                opacity: 0.65,
              }}
            >
              Open Seat
            </div>
          );
        }

        const isMe = player.id === myId;
        const colors = getAvatarStyle(player.avatarSeed || player.name);
        const initials = (player.name.trim() || '??').slice(0, 2).toUpperCase();

        return (
          <motion.div
            key={player.id}
            variants={STAGGER_ITEM}
            whileHover={{ y: -2 }}
            className="bloomm-card"
            style={{
              minHeight: 108,
              padding: '12px 8px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              position: 'relative',
              opacity: player.isConnected ? 1 : 0.6,
              boxShadow: isMe && mySpeaking ? 'var(--glow-speaking)' : undefined,
            }}
          >
            {amIHost && !isMe && (
              <button
                type="button"
                onClick={() => socket.emit('room:kick', player.id)}
                title={`Kick ${player.name}`}
                style={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                  padding: 2,
                }}
              >
                <UserX size={13} />
              </button>
            )}

            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: colors.bg,
                color: colors.fg,
                display: 'grid',
                placeItems: 'center',
                fontWeight: 900,
                fontSize: '0.86rem',
              }}
            >
              {initials}
            </div>

            <div
              style={{
                fontWeight: 800,
                fontSize: '0.82rem',
                textAlign: 'center',
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {player.name} {isMe ? '(You)' : ''}
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
              {player.isHost && (
                <span
                  className="bloomm-pill"
                  style={{ padding: '2px 8px', fontSize: '0.68rem', fontWeight: 800 }}
                >
                  <Shield size={10} /> Host
                </span>
              )}
              {player.isConductor && (
                <span
                  className="bloomm-pill"
                  style={{
                    padding: '2px 8px',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    color: 'var(--accent)',
                  }}
                >
                  <Crown size={10} /> Conductor
                </span>
              )}
              {player.isMuted && <MicOff size={13} color="var(--text-muted)" />}
            </div>
          </motion.div>
        );
      })}
    </motion.div>
  );
}