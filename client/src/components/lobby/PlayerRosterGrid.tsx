import { motion } from 'framer-motion';
import { Crown, MicOff, Shield, Swords, UserX } from 'lucide-react';
import { Player } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { getAuraMeta, getTitleMeta } from '../../config/flexCatalog';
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
  speakingIds?: string[];
  onChallengePlayer?: (player: Player) => void;
}

export function PlayerRosterGrid({
  players,
  maxPlayers,
  myId,
  amIHost,
  mySpeaking,
  speakingIds = [],
  onChallengePlayer,
}: PlayerRosterGridProps) {
  const speakingSet = new Set(speakingIds);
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
        gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
        gap: 10,
      }}
    >
      {seatSlots.map((player, idx) => {
        if (!player) {
          return (
            <div
              key={`empty-${idx}`}
              style={{
                minHeight: 126,
                borderRadius: 20,
                background: 'var(--bg-card)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                border: '1.5px dashed var(--border-subtle)',
                display: 'grid',
                placeItems: 'center',
                fontSize: '0.76rem',
                fontWeight: 700,
                color: 'var(--text-muted)',
                opacity: 0.72,
              }}
            >
              Open Seat
            </div>
          );
        }

        const isMe = player.id === myId;
        const isTalking = (isMe && mySpeaking) || (speakingSet.has(player.id) && !player.isMuted);
        const aura = getAuraMeta(player.flexAura);
        const titleMeta = getTitleMeta(player.flexTitle);
        const colors = getAvatarStyle(player.avatarSeed || player.name);
        const initials = (player.name.trim() || '??').slice(0, 2).toUpperCase();

        return (
          <motion.div
            key={player.id}
            variants={STAGGER_ITEM}
            whileHover={{ y: -2 }}
            className="bloomm-card"
            style={{
              minHeight: 126,
              padding: '12px 8px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              position: 'relative',
              opacity: player.isConnected ? 1 : 0.6,
              borderColor: isTalking ? aura.color : 'var(--border-subtle)',
              boxShadow: isTalking ? aura.glow : undefined,
              transition: 'border-color 140ms ease, box-shadow 140ms ease',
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
                width: 42,
                height: 42,
                borderRadius: '50%',
                background: colors.bg,
                color: colors.fg,
                border: `2.5px solid ${aura.color}`,
                boxShadow: isTalking ? aura.glow : 'none',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 900,
                fontSize: '0.86rem',
                transition: 'box-shadow 140ms ease',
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

            <div
              style={{
                fontSize: '0.64rem',
                fontWeight: 700,
                color: 'var(--text-muted)',
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {titleMeta.label}
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
              {player.isHost && (
                <span className="bloomm-pill" style={{ padding: '2px 8px', fontSize: '0.66rem', fontWeight: 800 }}>
                  <Shield size={10} /> Host
                </span>
              )}
              {player.isConductor && (
                <span
                  className="bloomm-pill"
                  style={{ padding: '2px 8px', fontSize: '0.66rem', fontWeight: 800, color: 'var(--accent)' }}
                >
                  <Crown size={10} /> Conductor
                </span>
              )}
              {player.isMuted && <MicOff size={13} color="var(--text-muted)" />}
            </div>

            {/* 1-Tap 2-Player Duel Challenge Button */}
            {!isMe && player.isConnected && onChallengePlayer && (
              <button
                type="button"
                onClick={() => onChallengePlayer(player)}
                className="bloomm-pill"
                style={{
                  marginTop: 2,
                  padding: '3px 10px',
                  fontSize: '0.68rem',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent)',
                }}
              >
                <Swords size={11} /> Duel
              </button>
            )}
          </motion.div>
        );
      })}
    </motion.div>
  );
}