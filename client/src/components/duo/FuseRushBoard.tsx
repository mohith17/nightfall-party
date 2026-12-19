import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, Send } from 'lucide-react';
import { DuoMatchView, FuseRushView } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { PillButton } from '../../ui/primitives/PillButton';

interface FuseRushBoardProps {
  match: DuoMatchView;
  myId: string;
}

export function FuseRushBoard({ match, myId }: FuseRushBoardProps) {
  const view = match.view as FuseRushView;
  const [draft, setDraft] = useState('');
  const [msLeft, setMsLeft] = useState(() => Math.max(0, view.turnDeadline - Date.now()));

  const holder = match.players[view.holderIndex];
  const isMyTurn = match.status === 'PLAYING' && holder.id === myId;

  // Smooth ticking fuse bar synced to server deadline
  useEffect(() => {
    if (match.status !== 'PLAYING') {
      setMsLeft(0);
      return;
    }
    const update = () => setMsLeft(Math.max(0, view.turnDeadline - Date.now()));
    update();
    const id = window.setInterval(update, 60);
    return () => window.clearInterval(id);
  }, [view.turnDeadline, match.status]);

  // Clear input when the bomb passes away
  useEffect(() => {
    if (!isMyTurn) setDraft('');
  }, [isMyTurn, view.turnCount]);

  const submitWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMyTurn || !draft.trim()) return;
    socket.emit('duo:action', { type: 'SUBMIT_WORD', word: draft.trim() });
    setDraft('');
  };

  const pct = Math.min(100, Math.max(0, (msLeft / Math.max(1, view.turnDurationMs)) * 100));
  const urgent = pct < 32;

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {/* Player Hearts & Bomb Holder Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {match.players.map((p, idx) => {
          const hasBomb = match.status === 'PLAYING' && view.holderIndex === idx;
          const hearts = view.hearts[idx];
          return (
            <div
              key={p.id}
              style={{
                padding: '10px 12px',
                borderRadius: 14,
                background: hasBomb ? 'rgba(251, 113, 133, 0.16)' : 'var(--bg-pill)',
                border: `1.5px solid ${hasBomb ? '#fb7185' : 'var(--border-subtle)'}`,
                textAlign: 'center',
                display: 'grid',
                gap: 4,
              }}
            >
              <div style={{ fontWeight: 900, fontSize: '0.86rem' }}>
                {hasBomb ? '💣 ' : ''}
                {p.name}
              </div>
              <div style={{ fontSize: '0.95rem', letterSpacing: 2 }}>
                {'❤️'.repeat(hearts)}
                {'🖤'.repeat(Math.max(0, view.maxHearts - hearts))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Center Prompt Bomb + Ticking Fuse Bar */}
      <div
        style={{
          padding: 16,
          borderRadius: 18,
          background: 'var(--bg-pill)',
          border: `1.5px solid ${urgent ? '#e11d48' : 'var(--accent)'}`,
          display: 'grid',
          gap: 10,
          textAlign: 'center',
          justifyItems: 'center',
        }}
      >
        {match.status === 'FINISHED' ? (
          <div style={{ fontSize: '0.98rem', fontWeight: 900, color: '#22c55e' }}>{match.headline}</div>
        ) : (
          <>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              TURN #{view.turnCount} · TYPE A WORD CONTAINING
            </div>

            <motion.div
              animate={urgent ? { scale: [1, 1.08, 1], rotate: [-2, 2, -2] } : { scale: 1 }}
              transition={{ repeat: urgent ? Infinity : 0, duration: 0.35 }}
              style={{
                fontSize: '2.1rem',
                fontWeight: 900,
                letterSpacing: 4,
                padding: '6px 22px',
                borderRadius: 16,
                background: urgent ? 'rgba(225, 29, 72, 0.24)' : 'var(--accent-soft)',
                color: urgent ? '#fb7185' : 'var(--accent)',
                border: `2px solid ${urgent ? '#fb7185' : 'var(--accent)'}`,
              }}
            >
              {view.prompt}
            </motion.div>

            {/* Live Fuse Bar */}
            <div style={{ width: '100%', maxWidth: 360, display: 'grid', gap: 4 }}>
              <div
                style={{
                  width: '100%',
                  height: 9,
                  borderRadius: 999,
                  background: 'rgba(148, 163, 184, 0.22)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: urgent ? '#e11d48' : '#f59e0b',
                    transition: 'width 60ms linear',
                  }}
                />
              </div>
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: urgent ? '#fb7185' : 'var(--text-muted)' }}>
                <Flame size={12} style={{ display: 'inline', verticalAlign: -2 }} /> {(msLeft / 1000).toFixed(1)}s left ·{' '}
                {isMyTurn ? 'YOUR BOMB — TYPE FAST!' : `${holder.name} holds the bomb...`}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Active Player Input */}
      {isMyTurn && (
        <form onSubmit={submitWord} style={{ display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              autoFocus
              maxLength={24}
              placeholder={`Type a word with "${view.prompt}"...`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="bloomm-pill"
              style={{ flex: 1, minWidth: 0, padding: '10px 14px', cursor: 'text' }}
            />
            <PillButton variant="primary" type="submit">
              <Send size={14} /> Toss
            </PillButton>
          </div>
          {view.lastError && (
            <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#fb7185', textAlign: 'center' }}>
              {view.lastError}
            </div>
          )}
        </form>
      )}

      {/* Status Event + Recent Words */}
      <div style={{ fontSize: '0.76rem', fontWeight: 700, textAlign: 'center', color: 'var(--text-muted)' }}>
        {view.lastEvent}
      </div>

      {view.history.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {[...view.history].reverse().slice(0, 6).map((h, i) => (
            <span key={`${h.word}-${i}`} className="bloomm-pill" style={{ padding: '3px 9px', fontSize: '0.68rem' }}>
              <strong>{h.word}</strong> ({h.playerName})
            </span>
          ))}
        </div>
      )}
    </div>
  );
}