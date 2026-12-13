import { Clock, Moon, SlidersHorizontal } from 'lucide-react';
import { RoomState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

interface DeckConfigCardProps {
  room: RoomState;
  amIHost: boolean;
}

export function DeckConfigCard({ room, amIHost }: DeckConfigCardProps) {
  if (room.gameId === 'undercover') {
    return (
      <GlassCard style={{ padding: '14px 18px', display: 'grid', gap: 6 }}>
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
      </GlassCard>
    );
  }

  if (room.gameId === 'avalon') {
    return (
      <GlassCard style={{ padding: '14px 18px', display: 'grid', gap: 6 }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--accent)' }}>
          🛡️ SECRET COUNCIL AUTO-ROLES ({room.players.length}/10 PLAYERS)
        </div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
          • <strong>1 Oracle</strong> sees the Saboteurs · <strong>1 Assassin</strong> hunts the Oracle at 3–0
          <br />
          • First faction to win <strong>3 of 5 missions</strong> claims the Council!
        </div>
      </GlassCard>
    );
  }

  if (room.gameId === 'wavelength') {
    return (
      <GlassCard style={{ padding: '14px 18px', display: 'grid', gap: 6 }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--accent)' }}>
          📻 VIBE DIAL TEAM SPLIT ({room.players.length} PLAYERS)
        </div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
          • Auto-splits into <strong>🔴 Team Crimson</strong> vs <strong>🔵 Team Indigo</strong>
          <br />
          • Rotating Psychics give 1 clue · First team to <strong>10 points</strong> wins!
        </div>
      </GlassCard>
    );
  }

  const updateMafiaCount = (
    key: 'mafiaCount' | 'doctorCount' | 'detectiveCount',
    delta: number
  ) => {
    if (!amIHost) return;
    const min = key === 'mafiaCount' ? 1 : 0;
    const nextVal = Math.max(min, Math.min(6, room.mafiaSettings[key] + delta));
    socket.emit('room:updateSettings', { mafiaSettings: { [key]: nextVal } });
  };

  const activeNightSec = room.mafiaSettings.nightSeconds ?? 25;

  return (
    <GlassCard style={{ padding: '14px 18px', display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', fontWeight: 800, color: 'var(--accent)' }}>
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
                style={{ background: 'none', border: 'none', cursor: amIHost ? 'pointer' : 'default', fontWeight: 900, color: 'inherit', padding: '0 3px' }}
              >
                −
              </button>
              <span>{room.mafiaSettings[item.key]}</span>
              <button
                type="button"
                disabled={!amIHost}
                onClick={() => updateMafiaCount(item.key, 1)}
                style={{ background: 'none', border: 'none', cursor: amIHost ? 'pointer' : 'default', fontWeight: 900, color: 'inherit', padding: '0 3px' }}
              >
                +
              </button>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            <Clock size={13} /> Debate:
          </span>
          {([60, 90, 120] as const).map((sec) => {
            const active = room.mafiaSettings.debateSeconds === sec;
            return (
              <PillButton
                key={sec}
                disabled={!amIHost}
                onClick={() => socket.emit('room:updateSettings', { mafiaSettings: { debateSeconds: sec } })}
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
              </PillButton>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            <Moon size={13} /> Night Turn:
          </span>
          {([15, 25, 35] as const).map((sec) => {
            const active = activeNightSec === sec;
            return (
              <PillButton
                key={sec}
                disabled={!amIHost}
                onClick={() => socket.emit('room:updateSettings', { mafiaSettings: { nightSeconds: sec } })}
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
              </PillButton>
            );
          })}
        </div>
      </div>
    </GlassCard>
  );
}