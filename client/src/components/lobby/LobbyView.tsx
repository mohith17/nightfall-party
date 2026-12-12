import { useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  LogOut,
  MicOff,
  Play,
  Shield,
  SlidersHorizontal,
  UserCheck,
  UserX,
  Zap,
} from 'lucide-react';
import { ChaosMutatorId, Player, RoomState, ThemeId } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { saveActiveRoom } from '../../socket/playerSession';

interface LobbyViewProps {
  room: RoomState;
  myId: string;
  mySpeaking: boolean;
  activeMutator: ChaosMutatorId;
  onOpenChaosModal: () => void;
  onExitRoom: () => void;
}

const THEMES: { id: ThemeId; label: string; dot: string }[] = [
  { id: 'pastel-cream' as ThemeId, label: 'Pastel', dot: '#f43f5e' },
  { id: 'burgundy-noir' as ThemeId, label: 'Burgundy', dot: '#9f1239' },
  { id: 'midnight-slate' as ThemeId, label: 'Midnight', dot: '#6366f1' },
];

const CHAOS_LABELS: Record<ChaosMutatorId, string> = {
  NONE: 'Chaos Mods',
  JESTER: '🃏 Secret Jester',
  PASS_THE_MIC: '🎙️ Pass the Mic',
  ANONYMOUS_WHISPER: '🕵️ Anon Whisper',
  KARMA_TRAP: '💣 Karma Trap',
};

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

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return '??';
  return clean.slice(0, 2).toUpperCase();
}

export function LobbyView({
  room,
  myId,
  mySpeaking,
  activeMutator,
  onOpenChaosModal,
  onExitRoom,
}: LobbyViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  const me = room.players.find((p) => p.id === myId);
  const amIHost = Boolean(me?.isHost);
  const isUndercover = room.gameId === 'undercover';

  const copyInvite = async () => {
    const shareUrl = `${window.location.origin}/?room=${room.code}`;
    await navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const updateMafiaCount = (
    key: 'mafiaCount' | 'doctorCount' | 'detectiveCount',
    delta: number
  ) => {
    if (!amIHost) return;
    const min = key === 'mafiaCount' ? 1 : 0;
    const nextVal = Math.max(min, Math.min(6, room.mafiaSettings[key] + delta));
    socket.emit('room:updateSettings', {
      mafiaSettings: { [key]: nextVal },
    });
  };

  // Show all joined players + up to 3 compact open-seat placeholders
  const emptyPreviewCount = Math.min(3, Math.max(0, room.maxPlayers - room.players.length));
  const seatSlots: (Player | null)[] = [
    ...room.players,
    ...Array.from({ length: emptyPreviewCount }, () => null),
  ];

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 14px', display: 'grid', gap: 12 }}>
      {/* 1. Room Code, Theme Switcher & Exit Bar */}
      <div
        className="bloomm-card"
        style={{
          padding: '16px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', letterSpacing: 0.6 }}>
            {isUndercover ? 'UNDERCOVER · WORD BLUFF LOBBY' : 'NIGHTFALL · MAFIA LOBBY'} (
            {room.players.length}/{room.maxPlayers})
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
            <span style={{ fontSize: '1.65rem', fontWeight: 900, letterSpacing: 2 }}>
              {room.code}
            </span>
            <button
              type="button"
              onClick={() => void copyInvite()}
              className="bloomm-pill"
              style={{ padding: '6px 12px', fontSize: '0.78rem', fontWeight: 700 }}
            >
              {copiedCode ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
              {copiedCode ? 'Copied!' : 'Invite'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {THEMES.map((t) => {
            const active = room.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={!amIHost}
                onClick={() => socket.emit('room:updateSettings', { theme: t.id })}
                className="bloomm-pill"
                style={{
                  padding: '6px 11px',
                  fontSize: '0.75rem',
                  fontWeight: active ? 800 : 600,
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  background: active ? 'var(--accent-soft)' : 'var(--bg-pill)',
                  opacity: amIHost || active ? 1 : 0.7,
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: t.dot,
                  }}
                />
                {t.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              saveActiveRoom('', me?.name ?? '');
              socket.emit('room:leave');
              onExitRoom();
            }}
            className="bloomm-pill"
            style={{
              padding: '6px 11px',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: '#e11d48',
            }}
          >
            <LogOut size={14} /> Exit
          </button>
        </div>
      </div>

      {/* 2. Conductor Mode, Chaos Mods & Start Game Bar */}
      <div
        className="bloomm-card"
        style={{
          padding: '14px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={!amIHost}
            onClick={() => socket.emit('room:updateSettings', { conductorMode: 'SYSTEM' })}
            className="bloomm-pill"
            style={{
              padding: '6px 11px',
              fontSize: '0.75rem',
              fontWeight: room.conductorMode === 'SYSTEM' ? 800 : 600,
              borderColor: room.conductorMode === 'SYSTEM' ? 'var(--accent)' : 'var(--border-subtle)',
              background: room.conductorMode === 'SYSTEM' ? 'var(--accent-soft)' : 'var(--bg-pill)',
            }}
          >
            <Bot size={13} /> System Auto
          </button>

          <button
            type="button"
            disabled={!amIHost}
            onClick={() => socket.emit('room:updateSettings', { conductorMode: 'HUMAN' })}
            className="bloomm-pill"
            style={{
              padding: '6px 11px',
              fontSize: '0.75rem',
              fontWeight: room.conductorMode === 'HUMAN' ? 800 : 600,
              borderColor: room.conductorMode === 'HUMAN' ? 'var(--accent)' : 'var(--border-subtle)',
              background: room.conductorMode === 'HUMAN' ? 'var(--accent-soft)' : 'var(--bg-pill)',
            }}
          >
            <UserCheck size={13} /> Human Host
          </button>

          {room.conductorMode === 'HUMAN' && (
            <button
              type="button"
              onClick={() => socket.emit('room:claimConductor')}
              className="bloomm-pill"
              style={{
                padding: '6px 11px',
                fontSize: '0.74rem',
                fontWeight: 800,
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              <Crown size={13} /> {me?.isConductor ? 'Conductor' : 'Claim Crown'}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', flexWrap: 'wrap' }}>
          {!isUndercover && (
            <button
              type="button"
              onClick={onOpenChaosModal}
              className="bloomm-pill"
              style={{
                padding: '7px 12px',
                fontSize: '0.76rem',
                fontWeight: 800,
                borderColor: activeMutator !== 'NONE' ? 'var(--accent)' : 'var(--border-subtle)',
                background: activeMutator !== 'NONE' ? 'var(--accent-soft)' : 'var(--bg-pill)',
                color: activeMutator !== 'NONE' ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              <Zap size={13} /> {CHAOS_LABELS[activeMutator]}
            </button>
          )}

          {amIHost ? (
            <button
              type="button"
              onClick={() => socket.emit('game:start')}
              className="bloomm-btn-primary"
              style={{ padding: '8px 16px', fontSize: '0.82rem' }}
            >
              <Play size={14} /> {isUndercover ? 'Start Undercover' : 'Start Nightfall'}
            </button>
          ) : (
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Waiting for host...
            </span>
          )}
        </div>
      </div>

      {/* 3. Game-Specific Deck Configuration */}
      {isUndercover ? (
        <div className="bloomm-card" style={{ padding: '14px 18px', display: 'grid', gap: 6 }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--accent)' }}>
            🕵️ UNDERCOVER AUTO-DECK ({room.players.length} PLAYERS)
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
            • <strong>4 players:</strong> 3 Civilians + 1 Undercover
            <br />
            • <strong>5–7 players:</strong> Civilians + 1 Undercover + 1 Mr. White
            <br />
            • <strong>8+ players:</strong> Civilians + 2–3 Undercover + 1 Mr. White
          </div>
        </div>
      ) : (
        <div
          className="bloomm-card"
          style={{
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.75rem',
              fontWeight: 800,
              color: 'var(--accent)',
            }}
          >
            <SlidersHorizontal size={14} /> DECK SETUP
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { key: 'mafiaCount', label: 'Mafia' },
                { key: 'doctorCount', label: 'Doctor' },
                { key: 'detectiveCount', label: 'Detective' },
              ] as const
            ).map((item) => (
              <div
                key={item.key}
                className="bloomm-pill"
                style={{ padding: '5px 11px', fontSize: '0.78rem', fontWeight: 700, gap: 8 }}
              >
                <span>{item.label}:</span>
                <button
                  type="button"
                  disabled={!amIHost}
                  onClick={() => updateMafiaCount(item.key, -1)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: amIHost ? 'pointer' : 'default',
                    fontWeight: 900,
                    color: 'inherit',
                    padding: '0 3px',
                  }}
                >
                  −
                </button>
                <span>{room.mafiaSettings[item.key]}</span>
                <button
                  type="button"
                  disabled={!amIHost}
                  onClick={() => updateMafiaCount(item.key, 1)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: amIHost ? 'pointer' : 'default',
                    fontWeight: 900,
                    color: 'inherit',
                    padding: '0 3px',
                  }}
                >
                  +
                </button>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: '0.76rem',
                color: 'var(--text-muted)',
                fontWeight: 700,
              }}
            >
              <Clock size={13} /> Debate:
            </span>
            {([60, 90, 120] as const).map((sec) => {
              const active = room.mafiaSettings.debateSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  disabled={!amIHost}
                  onClick={() =>
                    socket.emit('room:updateSettings', { mafiaSettings: { debateSeconds: sec } })
                  }
                  className="bloomm-pill"
                  style={{
                    padding: '4px 10px',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    background: active ? 'var(--accent)' : 'var(--bg-pill)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  {sec}s
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Compact Player Roster Grid */}
      <div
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

          return (
            <div
              key={player.id}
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
                {getInitials(player.name)}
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
            </div>
          );
        })}
      </div>

      <div style={{ textAlign: 'center', fontSize: '0.73rem', color: 'var(--text-muted)' }}>
        Minimum 4 players to start · Up to {room.maxPlayers} players can join using code <strong>{room.code}</strong>
      </div>
    </div>
  );
}