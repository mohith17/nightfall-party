import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  EyeOff,
  Globe,
  Lock,
  LogOut,
  Moon,
  Palette,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { RoomState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { clearActiveRoom } from '../../socket/playerSession';
import { THEME_LIST } from '../../ui/theme/themeRegistry';
import { PillButton } from '../../ui/primitives/PillButton';
import { DotMatrixText } from '../../ui/effects/DotMatrixText';

interface LobbyHeaderBarProps {
  room: RoomState;
  amIHost: boolean;
  myName: string;
  onExitRoom: () => void;
}

const GAME_OPTIONS = [
  { id: 'mafia', label: 'Nightfall: Mafia', short: 'Mafia', icon: <Moon size={13} /> },
  { id: 'undercover', label: 'Undercover: Word Bluff', short: 'Undercover', icon: <EyeOff size={13} /> },
  { id: 'avalon', label: 'Secret Council', short: 'Secret Council', icon: <ShieldCheck size={13} /> },
  { id: 'wavelength', label: 'Vibe Dial', short: 'Vibe Dial', icon: <Radio size={13} /> },
];

export function LobbyHeaderBar({ room, amIHost, onExitRoom }: LobbyHeaderBarProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [openMenu, setOpenMenu] = useState<'THEME' | 'GAME' | null>(null);
  const controlsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (controlsRef.current && !controlsRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [openMenu]);

  const activeTheme = THEME_LIST.find((t) => t.id === room.theme) ?? THEME_LIST[0];
  const activeGame = GAME_OPTIONS.find((g) => g.id === room.gameId) ?? GAME_OPTIONS[0];

  const copyInvite = async () => {
    const shareUrl = `${window.location.origin}/?room=${room.code}`;
    await navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div
      className="bloomm-card"
      style={{
        padding: '16px 18px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
        position: 'relative',
        zIndex: 45,
        transform: 'translateZ(0)',
      }}
    >
      <div>
        <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', letterSpacing: 0.6 }}>
          {activeGame.label.toUpperCase()} LOBBY ({room.players.length}/{room.maxPlayers})
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
          <span style={{ fontSize: '1.65rem', fontWeight: 900, letterSpacing: 2 }}>
            <DotMatrixText text={room.code} />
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

      <div
        ref={controlsRef}
        style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', position: 'relative', zIndex: 50 }}
      >
        {/* Always-Visible Public / Private Room Switch (Host can toggle in Lounge or Game Setup) */}
        <PillButton
          active={room.isPublic}
          disabled={!amIHost}
          onClick={() => socket.emit('room:setPublic', !room.isPublic)}
          title={
            amIHost
              ? room.isPublic
                ? 'Room is Public on /hub — tap to make Private'
                : 'Room is Private (code only) — tap to list on /hub'
              : room.isPublic
                ? 'Public room (listed on /hub)'
                : 'Private invite-only room'
          }
          style={{
            padding: '6px 11px',
            fontSize: '0.74rem',
            fontWeight: 800,
            borderColor: room.isPublic ? '#22c55e' : 'var(--border-subtle)',
            color: room.isPublic ? '#22c55e' : 'var(--text-primary)',
          }}
        >
          {room.isPublic ? <Globe size={13} /> : <Lock size={13} />}
          <span>{room.isPublic ? 'Public' : 'Private'}</span>
        </PillButton>

        <div style={{ position: 'relative' }}>
          <PillButton
            onClick={() => setOpenMenu((m) => (m === 'THEME' ? null : 'THEME'))}
            title={amIHost ? 'Change room theme' : 'Current room theme (Host controls)'}
            style={{ padding: '6px 11px', fontSize: '0.75rem', fontWeight: 700 }}
          >
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: activeTheme.dot }} />
            <span>{activeTheme.label}</span>
            <ChevronDown size={13} />
          </PillButton>

          {openMenu === 'THEME' && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="bloomm-card"
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                right: 0,
                minWidth: 162,
                padding: 6,
                borderRadius: 16,
                display: 'grid',
                gap: 4,
                zIndex: 95,
                boxShadow: '0 14px 30px rgba(0,0,0,0.28)',
              }}
            >
              <div style={{ fontSize: '0.66rem', fontWeight: 800, color: 'var(--text-muted)', padding: '3px 8px', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Palette size={11} /> {amIHost ? 'ROOM THEME' : 'HOST THEME'}
              </div>
              {THEME_LIST.map((t) => {
                const selected = room.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    disabled={!amIHost}
                    onClick={() => {
                      socket.emit('room:updateSettings', { theme: t.id });
                      setOpenMenu(null);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 11,
                      border: 'none',
                      fontFamily: 'inherit',
                      fontSize: '0.78rem',
                      fontWeight: selected ? 800 : 600,
                      cursor: amIHost ? 'pointer' : 'default',
                      background: selected ? 'var(--accent-soft)' : 'transparent',
                      color: selected ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <span style={{ width: 9, height: 9, borderRadius: '50%', background: t.dot }} />
                      {t.label}
                    </span>
                    {selected && <Check size={13} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div style={{ position: 'relative' }}>
          <PillButton
            onClick={() => setOpenMenu((m) => (m === 'GAME' ? null : 'GAME'))}
            title={amIHost ? 'Switch game mode in this room' : 'Active game mode (Host controls)'}
            style={{
              padding: '6px 11px',
              fontSize: '0.75rem',
              fontWeight: 800,
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            {activeGame.icon}
            <span>{activeGame.short}</span>
            <ChevronDown size={13} />
          </PillButton>

          {openMenu === 'GAME' && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="bloomm-card"
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                right: 0,
                minWidth: 205,
                padding: 6,
                borderRadius: 16,
                display: 'grid',
                gap: 4,
                zIndex: 95,
                boxShadow: '0 14px 30px rgba(0,0,0,0.28)',
              }}
            >
              <div style={{ fontSize: '0.66rem', fontWeight: 800, color: 'var(--text-muted)', padding: '3px 8px' }}>
                {amIHost ? 'SWITCH GAME MODE' : 'SELECTED GAME'}
              </div>
              {GAME_OPTIONS.map((g) => {
                const selected = room.gameId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    disabled={!amIHost}
                    onClick={() => {
                      socket.emit('room:switchGame', g.id);
                      setOpenMenu(null);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 11,
                      border: 'none',
                      fontFamily: 'inherit',
                      fontSize: '0.78rem',
                      fontWeight: selected ? 800 : 600,
                      cursor: amIHost ? 'pointer' : 'default',
                      background: selected ? 'var(--accent-soft)' : 'transparent',
                      color: selected ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      {g.icon}
                      {g.label}
                    </span>
                    {selected && <Check size={13} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <PillButton
          onClick={() => {
            clearActiveRoom();
            socket.emit('room:leave');
            onExitRoom();
          }}
          style={{ padding: '6px 11px', fontSize: '0.75rem', fontWeight: 700, color: '#e11d48' }}
        >
          <LogOut size={14} /> Exit
        </PillButton>
      </div>
    </div>
  );
}