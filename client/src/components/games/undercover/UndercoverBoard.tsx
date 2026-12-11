import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  Mic,
  RotateCcw,
  Send,
  SkipForward,
  Trophy,
  Vote,
} from 'lucide-react';
import { GamePhaseSnapshot, RoomState, UndercoverClientView } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';

interface UndercoverBoardProps {
  room: RoomState;
  phase: GamePhaseSnapshot;
  gameView: unknown;
  myId: string;
}

export function UndercoverBoard({ room, phase, gameView, myId }: UndercoverBoardProps) {
  const view = gameView as UndercoverClientView | null;
  const [hideWord, setHideWord] = useState(false);
  const [guessText, setGuessText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!phase.endsAt) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      setSecondsLeft(Math.max(0, Math.ceil((phase.endsAt! - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [phase.endsAt]);

  if (!view) return null;

  const amIHostOrConductor = room.players.some(
    (p) => p.id === myId && (p.isHost || p.isConductor)
  );
  const nameOf = (id: string | null) =>
    room.players.find((p) => p.id === id)?.name ?? 'Player';

  const isMyClueTurn = view.phase === 'CLUE_ROUND' && view.currentSpeakerId === myId;
  const isMyMrWhiteGuess =
    view.phase === 'MR_WHITE_GUESS' && view.mrWhitePlayerId === myId;

  const submitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guessText.trim()) return;
    socket.emit('game:action', { type: 'MR_WHITE_GUESS', guess: guessText });
    setGuessText('');
  };

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', padding: '16px 14px', display: 'grid', gap: 12 }}>
      {/* Top Phase & Timer Banner */}
      <div
        className="bloomm-card"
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
            UNDERCOVER: WORD BLUFF · ROUND {view.round}
          </div>
          <div style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: 2 }}>
            {view.phase.replaceAll('_', ' ')}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {phase.endsAt && (
            <span className="bloomm-pill" style={{ fontWeight: 800, fontSize: '0.82rem' }}>
              <Clock size={14} color="var(--accent)" /> {secondsLeft}s
            </span>
          )}
          {amIHostOrConductor && (
            <button
              type="button"
              onClick={() => socket.emit('game:resetToLobby')}
              className="bloomm-pill"
              style={{ fontSize: '0.74rem', padding: '6px 10px' }}
            >
              <RotateCcw size={13} /> End
            </button>
          )}
        </div>
      </div>

      {/* Headline Callout */}
      {view.headline && (
        <div
          className="bloomm-card"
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
        </div>
      )}

      {/* Secret Word / Mr. White Card */}
      {view.myRole !== 'CONDUCTOR' && (
        <motion.div
          initial={{ scale: 0.98, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bloomm-card"
          style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}
        >
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              YOUR SECRET WORD {view.myRole === 'MR_WHITE' ? '(BLANK CARD)' : ''}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: 4, letterSpacing: 0.4 }}>
              {hideWord
                ? '••••••••'
                : view.myRole === 'MR_WHITE'
                  ? '🤍 MR. WHITE (NO WORD!)'
                  : view.myWord ?? '—'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 3 }}>
              {view.myRole === 'MR_WHITE'
                ? 'Listen closely to clues and blend in without knowing the word!'
                : 'Give a clever 1-sentence clue—not too obvious, not too sus.'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setHideWord((v) => !v)}
            className="bloomm-pill"
            style={{ padding: '7px 11px', fontSize: '0.76rem', fontWeight: 800 }}
          >
            {hideWord ? <Eye size={14} /> : <EyeOff size={14} />}
            {hideWord ? 'Peek' : 'Hide'}
          </button>
        </motion.div>
      )}

      {/* Turn-by-Turn Voice Circle Banner (CLUE_ROUND) */}
      {view.phase === 'CLUE_ROUND' && view.currentSpeakerId && (
        <div
          className="bloomm-card"
          style={{
            padding: 16,
            borderColor: isMyClueTurn ? '#16a34a' : 'var(--border-subtle)',
            background: isMyClueTurn ? 'rgba(22, 163, 74, 0.12)' : 'var(--bg-card)',
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '0.92rem' }}>
              <Mic size={17} color="#16a34a" />
              {isMyClueTurn
                ? 'YOUR TURN! Say a 1-sentence clue on voice!'
                : `${nameOf(view.currentSpeakerId)} is giving a voice clue...`}
            </div>

            {(isMyClueTurn || amIHostOrConductor) && (
              <button
                type="button"
                onClick={() => socket.emit('game:action', { type: 'NEXT_SPEAKER' })}
                className="bloomm-btn-primary"
                style={{ padding: '7px 13px', fontSize: '0.78rem' }}
              >
                Done Clue <ArrowRight size={14} />
              </button>
            )}
          </div>

          {/* Speaking Order Chips */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {view.speakerOrder.map((pid, idx) => {
              const active = pid === view.currentSpeakerId;
              return (
                <span
                  key={pid}
                  className="bloomm-pill"
                  style={{
                    padding: '4px 10px',
                    fontSize: '0.72rem',
                    fontWeight: active ? 800 : 600,
                    borderColor: active ? '#16a34a' : 'var(--border-subtle)',
                    background: active ? 'rgba(22, 163, 74, 0.18)' : 'var(--bg-pill)',
                  }}
                >
                  {idx + 1}. {nameOf(pid)}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Discussion Skip Bar */}
      {view.phase === 'DISCUSSION' && view.isAlive && view.myRole !== 'CONDUCTOR' && (
        <div
          className="bloomm-card"
          style={{
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>
            Ready to vote? ({view.discussionSkipCount}/{view.aliveCount} ready)
          </span>
          <button
            type="button"
            disabled={view.hasSkippedDiscussion}
            onClick={() => socket.emit('game:action', { type: 'SKIP_DISCUSSION' })}
            className="bloomm-pill"
            style={{
              fontSize: '0.76rem',
              fontWeight: 800,
              borderColor: 'var(--accent)',
              opacity: view.hasSkippedDiscussion ? 0.55 : 1,
            }}
          >
            <SkipForward size={13} />
            {view.hasSkippedDiscussion ? 'Waiting for Squad...' : 'Vote Early'}
          </button>
        </div>
      )}

      {/* Mr. White Clutch Last-Chance Guess Box */}
      {view.phase === 'MR_WHITE_GUESS' && (
        <div
          className="bloomm-card"
          style={{
            padding: 16,
            borderColor: '#f59e0b',
            background: 'rgba(245, 158, 11, 0.14)',
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <HelpCircle size={17} color="#d97706" />
            {isMyMrWhiteGuess
              ? 'YOU WERE CAUGHT! Guess the Civilians’ secret word to steal the win:'
              : `${nameOf(view.mrWhitePlayerId)} is Mr. White — waiting for their final word guess...`}
          </div>

          {isMyMrWhiteGuess && (
            <form onSubmit={submitGuess} style={{ display: 'flex', gap: 8 }}>
              <input
                placeholder="Type the Civilians' secret word..."
                value={guessText}
                onChange={(e) => setGuessText(e.target.value)}
                className="bloomm-pill"
                style={{ flex: 1, minWidth: 0, padding: '10px 14px', cursor: 'text' }}
              />
              <button type="submit" className="bloomm-btn-primary">
                <Send size={14} /> Guess!
              </button>
            </form>
          )}
        </div>
      )}

      {/* Game Over Word Reveal Banner */}
      {view.phase === 'GAME_OVER' && (
        <div
          className="bloomm-card"
          style={{
            padding: 16,
            borderColor: 'var(--accent)',
            display: 'grid',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 900, fontSize: '1.05rem', color: 'var(--accent)' }}>
            <Trophy size={18} />
            {view.winner === 'CIVILIANS'
              ? 'CIVILIANS WIN!'
              : view.winner === 'MR_WHITE'
                ? 'MR. WHITE WINS!'
                : 'UNDERCOVER WINS!'}
          </div>
          <div style={{ fontSize: '0.84rem' }}>
            • <strong>Civilians’ Word:</strong> {view.civilianWordReveal}<br />
            • <strong>Undercover’s Word:</strong> {view.undercoverWordReveal}
          </div>
          {amIHostOrConductor && (
            <button
              type="button"
              onClick={() => socket.emit('game:resetToLobby')}
              className="bloomm-btn-primary"
              style={{ justifyContent: 'center', marginTop: 4 }}
            >
              Play Again in Lobby
            </button>
          )}
        </div>
      )}

      {/* Player Roster & Voting Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        {view.players.map((p) => {
          const canVote =
            view.phase === 'VOTING' &&
            view.isAlive &&
            view.myRole !== 'CONDUCTOR' &&
            p.isAlive &&
            p.id !== myId;
          const isSelected = view.selectedVoteTargetId === p.id;
          const isSpeaker = view.phase === 'CLUE_ROUND' && view.currentSpeakerId === p.id;

          return (
            <div
              key={p.id}
              onClick={() => {
                if (canVote) {
                  socket.emit('game:action', { type: 'CAST_VOTE', targetId: p.id });
                }
              }}
              className="bloomm-card"
              style={{
                padding: 13,
                opacity: p.isAlive ? 1 : 0.55,
                cursor: canVote ? 'pointer' : 'default',
                borderColor: isSelected
                  ? 'var(--accent)'
                  : isSpeaker
                    ? '#16a34a'
                    : 'var(--border-subtle)',
                background: isSelected ? 'var(--accent-soft)' : 'var(--bg-card)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                  {nameOf(p.id)} {p.id === myId ? '(You)' : ''}
                </span>
                {p.hasVoted && view.phase === 'VOTING' && (
                  <CheckCircle2 size={14} color="#16a34a" />
                )}
              </div>

              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4 }}>
                {p.isAlive ? 'Alive' : 'Eliminated'}
                {p.role !== 'UNKNOWN' ? ` · ${p.role}` : ''}
                {p.secretWord ? ` (${p.secretWord})` : ''}
              </div>

              {view.phase === 'VOTING' && p.votesReceived > 0 && (
                <div style={{ marginTop: 6, fontSize: '0.74rem', fontWeight: 800, color: 'var(--accent)' }}>
                  <Vote size={12} style={{ display: 'inline', marginRight: 4 }} />
                  {p.votesReceived} vote{p.votesReceived > 1 ? 's' : ''}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Skip Vote Option during VOTING */}
      {view.phase === 'VOTING' && view.isAlive && view.myRole !== 'CONDUCTOR' && (
        <button
          type="button"
          onClick={() => socket.emit('game:action', { type: 'CAST_VOTE', targetId: 'SKIP' })}
          className="bloomm-pill"
          style={{
            justifyContent: 'center',
            padding: '10px 14px',
            fontWeight: 800,
            borderColor: view.selectedVoteTargetId === 'SKIP' ? 'var(--accent)' : 'var(--border-subtle)',
            background: view.selectedVoteTargetId === 'SKIP' ? 'var(--accent-soft)' : 'var(--bg-pill)',
          }}
        >
          Skip Vote (Don’t Eliminate Anyone)
        </button>
      )}
    </div>
  );
}