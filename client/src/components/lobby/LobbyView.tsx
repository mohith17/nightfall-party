import { useState } from 'react';
import { Bot, Check, Clock, Copy, Crown, LogOut, Minus, Play, Plus, Sliders, UserCheck } from 'lucide-react';
import { MafiaSettings, RoomState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { clearActiveRoom } from '../../socket/playerSession';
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
  const cfg = room.mafiaSettings;

  const copyCode = () => {
    void navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const updateMafia = (patch: Partial<MafiaSettings>) => {
    if (!isHost) return;
    socket.emit('room:updateSettings', { mafiaSettings: patch });
  };

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '28px 20px 110px' }}>
      {/* Top Room Header */}
      <div
        className="bloomm-card"
        style={{
          padding: 22,
          marginBottom: 18,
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
              clearActiveRoom();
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

      {/* Conductor & Start Bar */}
      <div
        className="bloomm-card"
        style={{
          padding: 18,
          marginBottom: 18,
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

      {/* Custom Role & Debate Timer Presets */}
      <div
        className="bloomm-card"
        style={{
          padding: 18,
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: '0.82rem', color: 'var(--accent)' }}>
            <Sliders size={15} /> DECK SETUP
          </span>

          {(
            [
              { key: 'mafiaCount', label: 'Mafia', min: 1, max: 5 },
              { key: 'doctorCount', label: 'Doctor', min: 0, max: 3 },
              { key: 'detectiveCount', label: 'Detective', min: 0, max: 3 },
            ] as const
          ).map((item) => (
            <div key={item.key} className="bloomm-pill" style={{ gap: 10 }}>
              <span>{item.label}:</span>
              <button
                disabled={!isHost || cfg[item.key] <= item.min}
                onClick={() => updateMafia({ [item.key]: cfg[item.key] - 1 })}
                style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: isHost ? 'pointer' : 'default', display: 'grid' }}
              >
                <Minus size={14} />
              </button>
              <strong>{cfg[item.key]}</strong>
              <button
                disabled={!isHost || cfg[item.key] >= item.max}
                onClick={() => updateMafia({ [item.key]: cfg[item.key] + 1 })}
                style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: isHost ? 'pointer' : 'default', display: 'grid' }}
              >
                <Plus size={14} />
              </button>
            </div>
          ))}
        </div>

        {/* Day Debate Timer Presets */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            <Clock size={14} /> Debate:
          </span>
          {([60, 90, 120] as const).map((sec) => (
            <button
              key={sec}
              disabled={!isHost}
              onClick={() => updateMafia({ debateSeconds: sec })}
              className={cfg.debateSeconds === sec ? 'bloomm-btn-primary' : 'bloomm-pill'}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              {sec}s
            </button>
          ))}
        </div>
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