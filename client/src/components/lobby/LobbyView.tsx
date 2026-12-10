import { useState } from 'react';
import { Bot, Check, Copy, Crown, LogOut, Play, UserCheck } from 'lucide-react';
import { RoomState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { PlayerGrid } from './PlayerGrid';
import { ThemeSwitcher } from './ThemeSwitcher';

interface LobbyViewProps {
  room: RoomState;
  myId: string;
  mySpeaking: boolean;
}

export function LobbyView({ room, myId, mySpeaking }: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const me = room.players.find((p) => p.id === myId);
  const isHost = Boolean(me?.isHost);

  const copyCode = () => {
    void navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '28px 20px 110px' }}>
      <div
        className="bloomm-card"
        style={{
          padding: 22,
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            NIGHTFALL · MAFIA LOBBY ({room.players.length}/{room.maxPlayers})
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
            <h1 style={{ fontSize: '1.75rem', letterSpacing: 2 }}>{room.code}</h1>
            <button onClick={copyCode} className="bloomm-pill">
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Invite'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <ThemeSwitcher current={room.theme} isHost={isHost} />
          <button
            onClick={() => {
              socket.emit('room:leave');
              window.location.reload();
            }}
            className="bloomm-pill"
            style={{ color: '#fb7185' }}
          >
            <LogOut size={15} /> Exit Room
          </button>
        </div>
      </div>

      <div
        className="bloomm-card"
        style={{
          padding: 18,
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            disabled={!isHost}
            onClick={() => socket.emit('room:updateSettings', { conductorMode: 'SYSTEM' })}
            className="bloomm-pill"
            style={{ borderColor: room.conductorMode === 'SYSTEM' ? 'var(--accent)' : 'var(--border-subtle)' }}
          >
            <Bot size={16} /> System Conductor (Auto)
          </button>

          <button
            disabled={!isHost}
            onClick={() => socket.emit('room:updateSettings', { conductorMode: 'HUMAN' })}
            className="bloomm-pill"
            style={{ borderColor: room.conductorMode === 'HUMAN' ? 'var(--accent)' : 'var(--border-subtle)' }}
          >
            <UserCheck size={16} /> Human Conductor (God Mode)
          </button>

          {room.conductorMode === 'HUMAN' && (
            <button
              onClick={() => socket.emit('room:claimConductor')}
              className="bloomm-pill"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Crown size={16} /> {me?.isConductor ? 'You are Conductor' : 'Claim Conductor Crown'}
            </button>
          )}
        </div>

        {isHost && (
          <button onClick={() => socket.emit('game:start')} className="bloomm-btn-primary">
            <Play size={16} /> Start Nightfall
          </button>
        )}
      </div>

      <PlayerGrid
        players={room.players}
        maxPlayers={room.maxPlayers}
        myId={myId}
        isHost={isHost}
        mySpeaking={mySpeaking}
      />
    </div>
  );
}