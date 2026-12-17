import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Lock,
  Repeat,
  RotateCcw,
  Send,
  Trophy,
} from 'lucide-react';
import { GamePhaseSnapshot, RoomState, WavelengthClientView } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';
import { GlassCard } from '../../../ui/primitives/GlassCard';
import { PillButton } from '../../../ui/primitives/PillButton';
import { SpectrumGauge } from './SpectrumGauge';

interface VibeDialBoardProps {
  room: RoomState;
  phase: GamePhaseSnapshot;
  gameView: unknown;
  myId: string;
}

export function VibeDialBoard({ room, phase, gameView, myId }: VibeDialBoardProps) {
  const view = gameView as WavelengthClientView | null;
  const [clueInput, setClueInput] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Keep slider smooth at 60fps locally while only sending updates to server every ~90ms
  const [localDial, setLocalDial] = useState(view?.dialPosition ?? 50);
  const lastDialEmitRef = useRef(0);

  useEffect(() => {
    if (view) setLocalDial(view.dialPosition);
  }, [view?.dialPosition]);

  useEffect(() => {
    if (!phase.endsAt) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((phase.endsAt! - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 350);
    return () => window.clearInterval(id);
  }, [phase.endsAt]);

  if (!view) return null;

  const amIHostOrConductor = room.players.some(
    (p) => p.id === myId && (p.isHost || p.isConductor)
  );
  const nameOf = (id: string) => room.players.find((p) => p.id === id)?.name ?? 'Player';

  const isPsychic = view.psychicId === myId;
  const isActiveTeam = view.myTeam === view.activeTeam;
  const canSteerDial = view.phase === 'TEAM_DIAL' && isActiveTeam && !isPsychic;
  const canBet = view.phase === 'OPPONENT_BET' && !isActiveTeam && view.myTeam !== 'CONDUCTOR';

  const submitClue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clueInput.trim()) return;
    socket.emit('game:action', { type: 'SUBMIT_CLUE', clue: clueInput });
    setClueInput('');
  };

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 14px', display: 'grid', gap: 12 }}>
      {/* Score & Phase Header */}
      <GlassCard
        style={{
          padding: '14px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--accent)', letterSpacing: 0.6 }}>
            VIBE DIAL · FIRST TO {view.targetScore} PTS
          </div>
          <div style={{ display: 'flex', gap: 12, fontWeight: 900, fontSize: '1rem', marginTop: 3 }}>
            <span style={{ color: '#fb7185' }}>🔴 CRIMSON: {view.crimsonScore}</span>
            <span style={{ color: '#818cf8' }}>🔵 INDIGO: {view.indigoScore}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {phase.endsAt && (
            <span className="bloomm-pill" style={{ fontWeight: 800, fontSize: '0.82rem' }}>
              <Clock size={14} color="var(--accent)" /> {secondsLeft}s
            </span>
          )}
          {amIHostOrConductor && (
            <PillButton onClick={() => socket.emit('game:resetToLobby')} style={{ fontSize: '0.74rem', padding: '6px 10px' }}>
              <RotateCcw size={13} /> End
            </PillButton>
          )}
        </div>
      </GlassCard>

      {/* Headline */}
      {view.headline && (
        <GlassCard
          style={{
            padding: '11px 15px',
            background: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            fontSize: '0.84rem',
            fontWeight: 700,
            color: 'var(--accent)',
          }}
        >
          {view.headline}
        </GlassCard>
      )}

      {/* Interactive Semi-Circular Spectrum Gauge */}
      <GlassCard style={{ padding: 18, display: 'grid', gap: 14 }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)' }}>
            PSYCHIC ({nameOf(view.psychicId).toUpperCase()}) CLUE
          </div>
          <div style={{ fontSize: '1.3rem', fontWeight: 900, marginTop: 3 }}>
            {view.clueText ? `“${view.clueText}”` : 'Waiting for Psychic clue...'}
          </div>
        </div>

        <SpectrumGauge
          leftLabel={view.leftLabel}
          rightLabel={view.rightLabel}
          dialPosition={localDial}
          targetCenter={view.targetCenter}
        />

        {/* Psychic Clue Input */}
        {view.phase === 'PSYCHIC_CLUE' && isPsychic && (
          <form onSubmit={submitClue} style={{ display: 'flex', gap: 8 }}>
            <input
              placeholder="Type a 1–3 word clue matching the red bullseye..."
              value={clueInput}
              onChange={(e) => setClueInput(e.target.value)}
              className="bloomm-pill"
              style={{ flex: 1, minWidth: 0, padding: '10px 14px', cursor: 'text' }}
            />
            <PillButton variant="primary" type="submit">
              <Send size={14} /> Send Clue
            </PillButton>
          </form>
        )}

        {/* Active Team Dial Slider */}
        {canSteerDial && (
          <div style={{ display: 'grid', gap: 10 }}>
            <input
              type="range"
              min={0}
              max={100}
              value={localDial}
              onChange={(e) => {
                const nextVal = Number(e.target.value);
                setLocalDial(nextVal);
                // Throttle socket emits to once every 90ms while dragging
                const now = Date.now();
                if (now - lastDialEmitRef.current >= 90) {
                  lastDialEmitRef.current = now;
                  socket.emit('game:action', { type: 'MOVE_DIAL', value: nextVal });
                }
              }}
              onPointerUp={() => {
                // Always sync the exact final value when user releases the slider
                socket.emit('game:action', { type: 'MOVE_DIAL', value: localDial });
              }}
              style={{ width: '100%', accentColor: 'var(--accent)', cursor: 'pointer' }}
            />
            <PillButton
              variant="primary"
              onClick={() => {
                socket.emit('game:action', { type: 'MOVE_DIAL', value: localDial });
                socket.emit('game:action', { type: 'LOCK_DIAL' });
              }}
              style={{ justifyContent: 'center' }}
            >
              <Lock size={14} /> Lock Needle at {localDial}
            </PillButton>
          </div>
        )}

        {/* Opponent Team Left/Right Bonus Bet */}
        {canBet && (
          <div style={{ display: 'flex', gap: 10 }}>
            <PillButton
              variant={view.opponentBet === 'LEFT' ? 'primary' : 'pill'}
              onClick={() => socket.emit('game:action', { type: 'PLACE_BET', side: 'LEFT' })}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              <ArrowLeft size={15} /> Bullseye is LEFT
            </PillButton>
            <PillButton
              variant={view.opponentBet === 'RIGHT' ? 'primary' : 'pill'}
              onClick={() => socket.emit('game:action', { type: 'PLACE_BET', side: 'RIGHT' })}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              Bullseye is RIGHT <ArrowRight size={15} />
            </PillButton>
          </div>
        )}
      </GlassCard>

      {view.phase === 'GAME_OVER' && view.winner && (
        <GlassCard style={{ padding: 18, textAlign: 'center', borderColor: 'var(--accent)' }}>
          <Trophy size={28} color="var(--accent)" style={{ margin: '0 auto 6px' }} />
          <h3 style={{ fontSize: '1.35rem' }}>
            {view.winner === 'TIE' ? 'TIE GAME!' : `TEAM ${view.winner} WINS!`}
          </h3>
          {amIHostOrConductor && (
            <PillButton
              variant="primary"
              onClick={() => socket.emit('game:resetToLobby')}
              style={{ marginTop: 10 }}
            >
              Back to Lobby
            </PillButton>
          )}
        </GlassCard>
      )}

      {/* Team Rosters */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {(['CRIMSON', 'INDIGO'] as const).map((team) => {
          const members = view.players.filter((p) => p.team === team);
          return (
            <GlassCard key={team} style={{ padding: 13 }}>
              <div
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  color: team === 'CRIMSON' ? '#fb7185' : '#818cf8',
                  marginBottom: 6,
                }}
              >
                {team === 'CRIMSON' ? '🔴 TEAM CRIMSON' : '🔵 TEAM INDIGO'}
              </div>
              <div style={{ display: 'grid', gap: 4, fontSize: '0.8rem', fontWeight: 700 }}>
                {members.map((m) => (
                  <div key={m.id}>
                    {nameOf(m.id)} {m.id === myId ? '(You)' : ''}{' '}
                    {m.id === view.psychicId ? '🔮' : ''}
                  </div>
                ))}
              </div>
            </GlassCard>
          );
        })}
      </div>

      {view.phase === 'PSYCHIC_CLUE' && !isPsychic && view.myTeam !== 'CONDUCTOR' && (
        <PillButton
          onClick={() => socket.emit('game:action', { type: 'SWITCH_TEAM' })}
          style={{ justifyContent: 'center', fontSize: '0.76rem' }}
        >
          <Repeat size={13} /> Switch Teams
        </PillButton>
      )}
    </div>
  );
}