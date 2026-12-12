import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  FastForward,
  FileText,
  LogOut,
  Search,
  Trophy,
} from 'lucide-react';
import { GamePhaseSnapshot, MafiaClientView, RoomState } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';
import { clearActiveRoom } from '../../../socket/playerSession';
import { SPRING_GENTLE } from '../../../ui/motion/presets';
import { GlassCard } from '../../../ui/primitives/GlassCard';
import { PillButton } from '../../../ui/primitives/PillButton';
import { RoleRevealCard } from './RoleRevealCard';
import { ConductorConsole } from './ConductorConsole';
import { SkyArcBanner } from './SkyArcBanner';
import { MafiaPlayerGrid } from './MafiaPlayerGrid';

interface MafiaBoardProps {
  room: RoomState;
  phase: GamePhaseSnapshot;
  gameView: unknown;
  myId: string;
}

export function MafiaBoard({ room, phase, gameView, myId }: MafiaBoardProps) {
  const view = gameView as MafiaClientView;
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [willDraft, setWillDraft] = useState(view.myLastWill ?? '');
  const [willSaved, setWillSaved] = useState(false);

  useEffect(() => {
    setWillDraft(view.myLastWill ?? '');
  }, [view.myLastWill]);

  useEffect(() => {
    if (!phase.endsAt) return setSecondsLeft(null);
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((phase.endsAt! - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [phase.endsAt]);

  const nameOf = (id: string) => room.players.find((p) => p.id === id)?.name ?? 'Unknown';
  const isHost = Boolean(room.players.find((p) => p.id === myId)?.isHost);

  const formatHeadline = (raw: string | null) => {
    if (!raw) return null;
    if (raw === 'PEACEFUL_NIGHT') return 'Dawn breaks — nobody was eliminated last night.';
    if (raw === 'NO_CONSENSUS') return 'The town could not agree on a vote today.';
    if (raw.startsWith('ELIMINATED:')) return `${nameOf(raw.split(':')[1])} was eliminated during the night.`;
    if (raw.startsWith('VOTED_OUT:')) return `${nameOf(raw.split(':')[1])} was voted out by the town.`;
    return raw;
  };

  const canTarget = (targetId: string, targetAlive: boolean) => {
    if (!view.isAlive || !targetAlive || view.myRole === 'CONDUCTOR') return false;
    if (view.phase === 'NIGHT_MAFIA' && view.myRole === 'MAFIA') return targetId !== myId;
    if (view.phase === 'NIGHT_DOCTOR' && view.myRole === 'DOCTOR') return true;
    if (view.phase === 'NIGHT_DETECTIVE' && view.myRole === 'DETECTIVE') return targetId !== myId;
    if (view.phase === 'DAY_VOTING') return targetId !== myId;
    return false;
  };

  const selectTarget = (targetId: string) => {
    if (view.phase === 'DAY_VOTING') {
      socket.emit('game:action', { type: 'DAY_VOTE', targetId });
    } else {
      socket.emit('game:action', { type: 'NIGHT_TARGET', targetId });
    }
  };

  const saveWill = (e: React.FormEvent) => {
    e.preventDefault();
    socket.emit('game:action', { type: 'SET_LAST_WILL', text: willDraft });
    setWillSaved(true);
    setTimeout(() => setWillSaved(false), 1600);
  };

  const isLowTime = secondsLeft !== null && secondsLeft <= 10;

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '18px 16px 32px' }}>
      {/* Top Phase Bar */}
      <GlassCard
        style={{
          padding: '16px 20px',
          marginBottom: 16,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--accent)', letterSpacing: 0.6 }}>
            ROUND {view.round} · ROOM {room.code}
          </span>
          <h2 style={{ fontSize: '1.4rem', marginTop: 2 }}>{view.phase.replaceAll('_', ' ')}</h2>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {secondsLeft !== null ? (
            <span
              className="bloomm-pill"
              style={{
                fontSize: '0.96rem',
                fontWeight: 800,
                color: isLowTime ? '#fb7185' : 'var(--accent)',
                borderColor: isLowTime ? '#fb7185' : 'var(--border-subtle)',
                animation: isLowTime ? 'pulseBeacon 1s infinite' : 'none',
              }}
            >
              <Clock size={15} /> {secondsLeft}s
            </span>
          ) : (
            <span className="bloomm-pill">Conductor Paced</span>
          )}

          {(isHost || view.myRole === 'CONDUCTOR') && (
            <PillButton onClick={() => socket.emit('game:stop')} style={{ color: '#fb7185' }}>
              Stop Game
            </PillButton>
          )}

          <PillButton
            onClick={() => {
              clearActiveRoom();
              socket.emit('room:leave');
              window.location.reload();
            }}
          >
            <LogOut size={15} /> Exit
          </PillButton>
        </div>
      </GlassCard>

      {/* Animated Moon/Sun Sky Arc & Narrator */}
      <SkyArcBanner phase={view.phase} myRole={view.myRole} />

      {/* Morning / Vote Headline */}
      <AnimatePresence mode="wait">
        {view.morningHeadline && (
          <motion.div
            key={view.morningHeadline}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={SPRING_GENTLE}
            className="bloomm-card"
            style={{
              padding: '14px 20px',
              marginBottom: 14,
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              fontWeight: 700,
            }}
          >
            {formatHeadline(view.morningHeadline)}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tombstone Last Will Reveal */}
      {view.latestTombstone && (
        <GlassCard
          style={{
            padding: '14px 20px',
            marginBottom: 16,
            borderColor: 'var(--accent)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <FileText size={20} color="var(--accent)" />
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--accent)' }}>
              LAST WILL OF {nameOf(view.latestTombstone.playerId).toUpperCase()}
            </div>
            <div style={{ fontStyle: 'italic', marginTop: 2 }}>“{view.latestTombstone.will}”</div>
          </div>
        </GlassCard>
      )}

      {/* Detective Investigation Report */}
      {view.detectiveReport && (
        <GlassCard
          style={{
            padding: '14px 20px',
            marginBottom: 16,
            borderColor: view.detectiveReport.isMafia ? '#fb7185' : '#4ade80',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Search size={18} color="#38bdf8" />
          <span>
            Investigation Result: <strong>{nameOf(view.detectiveReport.targetId)}</strong> is{' '}
            <strong style={{ color: view.detectiveReport.isMafia ? '#fb7185' : '#4ade80' }}>
              {view.detectiveReport.isMafia ? 'MAFIA' : 'NOT MAFIA'}
            </strong>
          </span>
        </GlassCard>
      )}

      {/* Human Conductor Controls */}
      {view.myRole === 'CONDUCTOR' && <ConductorConsole activeChannel={view.conductorChannel} />}

      {/* Winner Banner */}
      {view.phase === 'GAME_OVER' && view.winner && (
        <GlassCard
          style={{
            padding: 26,
            marginBottom: 18,
            textAlign: 'center',
            borderColor: 'var(--accent)',
          }}
        >
          <Trophy size={36} color="var(--accent)" style={{ margin: '0 auto 8px' }} />
          <h2 style={{ fontSize: '1.7rem' }}>{view.winner} WINS!</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>All secret roles have been revealed below.</p>
          <PillButton
            variant="primary"
            onClick={() => socket.emit('game:resetToLobby')}
            style={{ marginTop: 14 }}
          >
            Back to Lobby
          </PillButton>
        </GlassCard>
      )}

      {/* Secret Role Card */}
      <div style={{ marginBottom: 16 }}>
        <RoleRevealCard role={view.myRole} />
      </div>

      {/* Secret Last Will Editor (Alive Players) */}
      {view.isAlive && view.myRole !== 'CONDUCTOR' && view.phase !== 'GAME_OVER' && (
        <form
          onSubmit={saveWill}
          className="bloomm-card"
          style={{
            padding: '12px 16px',
            marginBottom: 16,
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.8rem',
              fontWeight: 800,
              color: 'var(--text-muted)',
            }}
          >
            <FileText size={15} /> Last Will:
          </span>
          <input
            value={willDraft}
            maxLength={140}
            onChange={(e) => setWillDraft(e.target.value)}
            placeholder="Write a 1-sentence note revealed if you are eliminated..."
            className="bloomm-pill"
            style={{ flex: 1, minWidth: 200, cursor: 'text' }}
          />
          <PillButton type="submit" style={{ color: 'var(--accent)' }}>
            {willSaved ? 'Saved ✓' : 'Save Will'}
          </PillButton>
        </form>
      )}

      {/* Skip Debate Majority Button */}
      {view.phase === 'DAY_DEBATE' && view.isAlive && view.myRole !== 'CONDUCTOR' && (
        <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'flex-end' }}>
          <PillButton
            variant={view.hasSkippedDebate ? 'primary' : 'pill'}
            disabled={view.hasSkippedDebate}
            onClick={() => socket.emit('game:action', { type: 'SKIP_DEBATE' })}
          >
            <FastForward size={15} />
            {view.hasSkippedDebate
              ? `Ready to Vote (${view.debateSkipCount}/${Math.floor(view.aliveCount / 2) + 1})`
              : `Skip Timer to Vote (${view.debateSkipCount}/${Math.floor(view.aliveCount / 2) + 1})`}
          </PillButton>
        </div>
      )}

      {/* Skip Vote Button during Day Voting */}
      {view.phase === 'DAY_VOTING' && view.isAlive && view.myRole !== 'CONDUCTOR' && (
        <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'flex-end' }}>
          <PillButton
            variant={view.hasVotedToday && view.selectedTargetId === null ? 'primary' : 'pill'}
            onClick={() => socket.emit('game:action', { type: 'DAY_VOTE', targetId: null })}
          >
            Skip Vote (Abstain)
          </PillButton>
        </div>
      )}

      {/* Staggered Player Action Grid */}
      <MafiaPlayerGrid
        players={view.players}
        phase={view.phase}
        myId={myId}
        selectedTargetId={view.selectedTargetId}
        nameOf={nameOf}
        canTarget={canTarget}
        onSelectTarget={selectTarget}
      />
    </div>
  );
}