import { useState } from 'react';
import { Check, Copy, LogOut } from 'lucide-react';
import { RoomState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { saveActiveRoom } from '../../socket/playerSession';
import { THEME_LIST } from '../../ui/theme/themeRegistry';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

interface LobbyHeaderBarProps {
  room: RoomState;
  amIHost: boolean;
  myName: string;
  onExitRoom: () => void;
}

export function LobbyHeaderBar({ room, amIHost, myName, onExitRoom }: LobbyHeaderBarProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  const lobbyTitle =
    room.gameId === 'undercover'
      ? 'UNDERCOVER · WORD BLUFF LOBBY'
      : room.gameId === 'avalon'
        ? 'SECRET COUNCIL · MISSION LOBBY'
        : room.gameId === 'wavelength'
          ? 'VIBE DIAL · SPECTRUM LOBBY'
          : 'NIGHTFALL · MAFIA LOBBY';

  const copyInvite = async () => {
    const shareUrl = `${window.location.origin}/?room=${room.code}`;
    await navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <GlassCard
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
          {lobbyTitle} ({room.players.length}/{room.maxPlayers})
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
          <span style={{ fontSize: '1.65rem', fontWeight: 900, letterSpacing: 2 }}>
            {room.code}
          </span>
          <PillButton
            onClick={() => void copyInvite()}
            style={{ padding: '6px 12px', fontSize: '0.78rem', fontWeight: 700 }}
          >
            {copiedCode ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
            {copiedCode ? 'Copied!' : 'Invite'}
          </PillButton>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {THEME_LIST.map((t) => {
          const active = room.theme === t.id;
          return (
            <PillButton
              key={t.id}
              active={active}
              disabled={!amIHost}
              onClick={() => socket.emit('room:updateSettings', { theme: t.id })}
              style={{
                padding: '6px 11px',
                fontSize: '0.75rem',
                opacity: amIHost || active ? 1 : 0.7,
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: t.dot }} />
              {t.label}
            </PillButton>
          );
        })}

        <PillButton
          onClick={() => {
            saveActiveRoom('', myName);
            socket.emit('room:leave');
            onExitRoom();
          }}
          style={{ padding: '6px 11px', fontSize: '0.75rem', fontWeight: 700, color: '#e11d48' }}
        >
          <LogOut size={14} /> Exit
        </PillButton>
      </div>
    </GlassCard>
  );
}