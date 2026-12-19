import { useState } from 'react';
import { motion } from 'framer-motion';
import { Brain, CheckCircle2, Clock, Send, Sparkles } from 'lucide-react';
import { DuoMatchView, MindMeldView } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { SPRING_TACTILE } from '../../ui/motion/presets';
import { PillButton } from '../../ui/primitives/PillButton';

interface MindMeldBoardProps {
  match: DuoMatchView;
  myId: string;
}

export function MindMeldBoard({ match, myId }: MindMeldBoardProps) {
  const view = match.view as MindMeldView;
  const [word, setWord] = useState('');
  const [localError, setLocalError] = useState('');

  const mySeatIdx = match.players.findIndex((p) => p.id === myId);
  const amPlayer = mySeatIdx !== -1;
  const iSubmitted = amPlayer ? view.submitted[mySeatIdx] : false;

  const submitWord = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = word.trim();
    if (!clean) return;

    const norm = clean.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
    const duplicate = view.history.some(
      (r) =>
        r.words[0].toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ') === norm ||
        r.words[1].toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ') === norm
    );
    if (duplicate) {
      setLocalError('Pick a fresh word not already revealed!');
      return;
    }

    setLocalError('');
    socket.emit('duo:action', { type: 'SUBMIT_WORD', word: clean });
    setWord('');
  };

  const lastRound = view.history[view.history.length - 1];

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {/* Guidance Banner */}
      <div
        style={{
          padding: '10px 14px',
          borderRadius: 14,
          background: 'var(--accent-soft)',
          border: '1px solid var(--accent)',
          fontSize: '0.8rem',
          fontWeight: 700,
          textAlign: 'center',
        }}
      >
        {match.status === 'FINISHED' ? (
          <span style={{ fontSize: '0.92rem', fontWeight: 900 }}>{match.headline}</span>
        ) : lastRound ? (
          <span>
            Round {view.round}/{view.maxRounds} · Find the bridge word between{' '}
            <strong style={{ color: 'var(--accent)' }}>“{lastRound.words[0]}”</strong> &{' '}
            <strong style={{ color: 'var(--accent)' }}>“{lastRound.words[1]}”</strong>!
          </span>
        ) : (
          <span>
            <Brain size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 5 }} />
            {view.sparkPrompt}
          </span>
        )}
      </div>

      {/* Live Lock-In Status Cards */}
      {match.status === 'PLAYING' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {match.players.map((p, idx) => {
            const locked = view.submitted[idx];
            return (
              <div
                key={p.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: 'var(--bg-pill)',
                  border: `1.5px solid ${locked ? '#22c55e' : 'var(--border-subtle)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  fontSize: '0.78rem',
                  fontWeight: 800,
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.name}
                </span>
                <span style={{ color: locked ? '#22c55e' : 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {locked ? <CheckCircle2 size={14} /> : <Clock size={14} />}
                  {locked ? 'Locked' : 'Thinking...'}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Secret Input Form for Active Players */}
      {match.status === 'PLAYING' && amPlayer && (
        iSubmitted ? (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 14,
              background: 'rgba(34, 197, 94, 0.14)',
              border: '1px solid #22c55e',
              textAlign: 'center',
              fontSize: '0.82rem',
              fontWeight: 800,
              color: '#22c55e',
            }}
          >
            🔒 Locked in “{view.myDraftSubmittedWord}” — waiting for your partner!
          </div>
        ) : (
          <form onSubmit={submitWord} style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                autoFocus
                maxLength={26}
                placeholder="Type your secret word..."
                value={word}
                onChange={(e) => setWord(e.target.value)}
                className="bloomm-pill"
                style={{ flex: 1, minWidth: 0, padding: '10px 14px', cursor: 'text' }}
              />
              <PillButton variant="primary" type="submit">
                <Send size={14} /> Lock Word
              </PillButton>
            </div>
            {localError && (
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#fb7185' }}>{localError}</div>
            )}
          </form>
        )
      )}

      {/* Word Convergence History Trail */}
      {view.history.length > 0 && (
        <div style={{ display: 'grid', gap: 6 }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-muted)' }}>
            CONVERGENCE TRAIL
          </div>
          {[...view.history].reverse().map((entry) => (
            <motion.div
              key={entry.round}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={SPRING_TACTILE}
              style={{
                display: 'grid',
                gridTemplateColumns: 'auto 1fr auto 1fr',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 12,
                background: entry.matched ? 'rgba(34, 197, 94, 0.18)' : 'var(--bg-pill)',
                border: `1px solid ${entry.matched ? '#22c55e' : 'var(--border-subtle)'}`,
                fontSize: '0.82rem',
                fontWeight: 800,
              }}
            >
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>R{entry.round}</span>
              <span style={{ textAlign: 'center' }}>{entry.words[0]}</span>
              <span style={{ color: entry.matched ? '#22c55e' : 'var(--accent)' }}>
                {entry.matched ? <Sparkles size={14} /> : '↔'}
              </span>
              <span style={{ textAlign: 'center' }}>{entry.words[1]}</span>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}