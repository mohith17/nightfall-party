import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Clock,
  FastForward,
  FileText,
  LogOut,
  Search,
  Skull,
  Trophy,
  Vote,
} from 'lucide-react';
import { GamePhaseSnapshot, MafiaClientView, RoomState } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';
import { clearActiveRoom } from '../../../socket/playerSession';
import { RoleRevealCard } from './RoleRevealCard';
import { ConductorConsole } from './ConductorConsole';
import { SkyArcBanner } from './SkyArcBanner';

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

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '24px 20px 115px' }}>
      {/* Top Phase Bar */}
      <div
        className="bloomm-card"
        style={{
          padding: '18px 22px',
          marginBottom: 18,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent)' }}>
            ROUND {view.round} · ROOM {room.code}
          </span>
          <h2 style={{ fontSize: '1.45rem', marginTop: 2 }}>{view.phase.replaceAll('_', ' ')}</h2>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {secondsLeft !== null ? (
            <span className="bloomm-pill" style={{ fontSize: '1rem', color: 'var(--accent)' }}>
              <Clock size={16} /> {secondsLeft}s
            </span>
          ) : (
            <span className="bloomm-pill">Conductor Paced</span>
          )}

          {(isHost || view.myRole === 'CONDUCTOR') && (
            <button onClick={() => socket.emit('game:stop')} className="bloomm-pill" style={{ color: '#fb7185' }}>
              Stop Game
            </button>
          )}

          <button
            onClick={() => {
              clearActiveRoom();
              socket.emit('room:leave');
              window.location.reload();
            }}
            className="bloomm-pill"
          >
            <LogOut size={15} /> Exit
          </button>
        </div>
      </div>

      {/* Animated Moon/Sun Sky Arc & Pookie Narrator */}
      <SkyArcBanner phase={view.phase} myRole={view.myRole} />

      {/* Morning / Vote Headline */}
      {view.morningHeadline && (
        <div
          className="bloomm-card"
          style={{ padding: '14px 20px', marginBottom: 14, background: 'var(--accent-soft)', fontWeight: 700 }}
        >
          {formatHeadline(view.morningHeadline)}
        </div>
      )}

      {/* Tombstone Last Will Reveal */}
      {view.latestTombstone && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bloomm-card"
          style={{
            padding: '14px 20px',
            marginBottom: 18,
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
            <div style={{ fontStyle: 'italic', marginTop: 2 }}>"{view.latestTombstone.will}"</div>
          </div>
        </motion.div>
      )}

      {/* Detective Investigation Report */}
      {view.detectiveReport && (
        <div
          className="bloomm-card"
          style={{ padding: '14px 20px', marginBottom: 18, display: 'flex', alignItems: 'center', gap: 10 }}
        >
          <Search size={18} color="#38bdf8" />
          <span>
            Investigation Result: <strong>{nameOf(view.detectiveReport.targetId)}</strong> is{' '}
            <strong style={{ color: view.detectiveReport.isMafia ? '#fb7185' : '#4ade80' }}>
              {view.detectiveReport.isMafia ? 'MAFIA' : 'NOT MAFIA'}
            </strong>
          </span>
        </div>
      )}

      {/* Human Conductor Controls */}
      {view.myRole === 'CONDUCTOR' && <ConductorConsole activeChannel={view.conductorChannel} />}

      {/* Winner Banner */}
      {view.phase === 'GAME_OVER' && view.winner && (
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bloomm-card"
          style={{ padding: 26, marginBottom: 18, textAlign: 'center', borderColor: 'var(--accent)' }}
        >
          <Trophy size={34} color="var(--accent)" style={{ margin: '0 auto 8px' }} />
          <h2 style={{ fontSize: '1.7rem' }}>{view.winner} WINS!</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>All secret roles have been revealed below.</p>
          <button
            onClick={() => socket.emit('game:resetToLobby')}
            className="bloomm-btn-primary"
            style={{ marginTop: 14 }}
          >
            Back to Lobby
          </button>
        </motion.div>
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
            marginBottom: 18,
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-muted)' }}>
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
          <button type="submit" className="bloomm-pill" style={{ color: 'var(--accent)' }}>
            {willSaved ? 'Saved ✓' : 'Save Will'}
          </button>
        </form>
      )}

      {/* Skip Debate Majority Button */}
      {view.phase === 'DAY_DEBATE' && view.isAlive && view.myRole !== 'CONDUCTOR' && (
        <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            disabled={view.hasSkippedDebate}
            onClick={() => socket.emit('game:action', { type: 'SKIP_DEBATE' })}
            className={view.hasSkippedDebate ? 'bloomm-btn-primary' : 'bloomm-pill'}
          >
            <FastForward size={15} />
            {view.hasSkippedDebate
              ? `Ready to Vote (${view.debateSkipCount}/${Math.floor(view.aliveCount / 2) + 1})`
              : `Skip Timer to Vote (${view.debateSkipCount}/${Math.floor(view.aliveCount / 2) + 1})`}
          </button>
        </div>
      )}

      {/* Skip Vote Button during Day Voting */}
      {view.phase === 'DAY_VOTING' && view.isAlive && view.myRole !== 'CONDUCTOR' && (
        <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={() => socket.emit('game:action', { type: 'DAY_VOTE', targetId: null })}
            className={view.hasVotedToday && view.selectedTargetId === null ? 'bloomm-btn-primary' : 'bloomm-pill'}
          >
            Skip Vote (Abstain)
          </button>
        </div>
      )}

      {/* Player Action Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 14 }}>
        {view.players.map((p) => {
          const actionAllowed = canTarget(p.id, p.isAlive);
          const isSelected = view.selectedTargetId === p.id;

          return (
            <motion.div
              key={p.id}
              layout
              className="bloomm-card"
              style={{
                padding: 16,
                opacity: p.isAlive ? 1 : 0.65,
                borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800 }}>
                    {nameOf(p.id)} {p.id === myId ? '(You)' : ''}
                  </span>
                  {!p.isAlive && <Skull size={15} color="var(--text-muted)" />}
                  {view.phase === 'DAY_VOTING' && p.isAlive && p.hasVoted && (
                    <span title="Voted" style={{ color: '#4ade80', display: 'inline-flex' }}>
                      <Check size={15} />
                    </span>
                  )}
                </div>

                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  {p.role === 'UNKNOWN' ? (p.isAlive ? 'Alive' : 'Eliminated') : p.role}
                </div>

                {p.revealedWill && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '6px 8px',
                      borderRadius: 10,
                      background: 'var(--bg-pill)',
                      fontSize: '0.75rem',
                      fontStyle: 'italic',
                    }}
                  >
                    "{p.revealedWill}"
                  </div>
                )}
              </div>

              {view.phase === 'DAY_VOTING' && p.votesReceived > 0 && (
                <span className="bloomm-pill" style={{ width: 'fit-content', fontSize: '0.75rem' }}>
                  <Vote size={12} /> {p.votesReceived} {p.votesReceived === 1 ? 'vote' : 'votes'}
                </span>
              )}

              {actionAllowed && (
                <button
                  onClick={() => selectTarget(p.id)}
                  className={isSelected ? 'bloomm-btn-primary' : 'bloomm-pill'}
                  style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
                >
                  <CheckCircle2 size={14} /> {isSelected ? 'Selected' : 'Select'}
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}