import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { DuoMatchView, InfinityXOView } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { SPRING_TACTILE } from '../../ui/motion/presets';
import { PillButton } from '../../ui/primitives/PillButton';

interface InfinityXOBoardProps {
  match: DuoMatchView;
  myId: string;
}

export function InfinityXOBoard({ match, myId }: InfinityXOBoardProps) {
  const view = match.view as InfinityXOView;
  const mySeatIdx = match.players.findIndex((p) => p.id === myId);
  const amPlayer = mySeatIdx !== -1;
  const isMyTurn =
    match.status === 'PLAYING' && view.phase === 'PLAYING' && mySeatIdx === view.turnIndex;

  return (
    <div style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
      {/* Score Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, width: '100%', alignItems: 'center' }}>
        {match.players.map((p, idx) => {
          const isTurn = match.status === 'PLAYING' && view.phase === 'PLAYING' && view.turnIndex === idx;
          const color = idx === 0 ? '#fb7185' : '#38bdf8';
          return (
            <div
              key={p.id}
              style={{
                padding: '8px 10px',
                borderRadius: 14,
                background: 'var(--bg-pill)',
                border: `1.5px solid ${isTurn ? color : 'var(--border-subtle)'}`,
                textAlign: 'center',
                order: idx === 0 ? 0 : 2,
              }}
            >
              <div style={{ fontWeight: 900, fontSize: '0.84rem', color }}>
                {idx === 0 ? '✕' : '◯'} {p.name}
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 900, marginTop: 2 }}>
                {p.score} <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>/ {view.winTarget}</span>
              </div>
            </div>
          );
        })}

        <div style={{ order: 1, fontSize: '0.72rem', fontWeight: 900, color: 'var(--text-muted)', textAlign: 'center' }}>
          R{view.round}
          <br />
          ♾️
        </div>
      </div>

      {/* Turn / Outcome Banner */}
      <div
        style={{
          width: '100%',
          padding: '8px 12px',
          borderRadius: 12,
          background: 'var(--accent-soft)',
          textAlign: 'center',
          fontSize: '0.78rem',
          fontWeight: 800,
        }}
      >
        {match.status === 'FINISHED' ? (
          <span style={{ color: '#22c55e', fontSize: '0.9rem' }}>{match.headline}</span>
        ) : view.phase === 'ROUND_OVER' && view.roundWinnerIndex !== null ? (
          <span style={{ color: '#22c55e' }}>
            🎉 {match.players[view.roundWinnerIndex].name} takes Round {view.round}!
          </span>
        ) : isMyTurn ? (
          <span>
            Your turn ({mySeatIdx === 0 ? '✕' : '◯'})!{' '}
            {view.fadingCell !== null ? 'Your pulsing mark vanishes on placement!' : 'Max 3 marks stay on board.'}
          </span>
        ) : (
          <span>⏳ Waiting for {match.players[view.turnIndex].name} to move...</span>
        )}
      </div>

      {/* 3x3 Neon Infinity Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 8,
          width: '100%',
          maxWidth: 280,
        }}
      >
        {Array.from({ length: 9 }, (_, cell) => {
          const isX = view.marks[0].includes(cell);
          const isO = view.marks[1].includes(cell);
          const occupied = isX || isO;
          const isFading = view.fadingCell === cell;
          const isWinCell = Boolean(view.winningLine?.includes(cell));
          const canTap = isMyTurn && !occupied;

          return (
            <motion.button
              key={cell}
              type="button"
              disabled={!canTap}
              whileHover={canTap ? { scale: 1.04 } : undefined}
              whileTap={canTap ? { scale: 0.94 } : undefined}
              transition={SPRING_TACTILE}
              onClick={() => socket.emit('duo:action', { type: 'PLACE', cell })}
              className="bloomm-card"
              style={{
                aspectRatio: '1 / 1',
                borderRadius: 18,
                cursor: canTap ? 'pointer' : 'default',
                display: 'grid',
                placeItems: 'center',
                position: 'relative',
                background: isWinCell
                  ? 'rgba(34, 197, 94, 0.24)'
                  : 'var(--bg-pill)',
                borderColor: isWinCell
                  ? '#22c55e'
                  : isFading
                    ? '#f59e0b'
                    : isX
                      ? 'rgba(251, 113, 133, 0.5)'
                      : isO
                        ? 'rgba(56, 189, 248, 0.5)'
                        : 'var(--border-subtle)',
                opacity: isFading ? 0.55 : 1,
                borderStyle: isFading ? 'dashed' : 'solid',
              }}
            >
              <span
                style={{
                  fontSize: '2.1rem',
                  fontWeight: 900,
                  lineHeight: 1,
                  color: isX ? '#fb7185' : isO ? '#38bdf8' : 'transparent',
                }}
              >
                {isX ? '✕' : isO ? '◯' : '·'}
              </span>
              {isFading && (
                <span
                  style={{
                    position: 'absolute',
                    bottom: 4,
                    fontSize: '0.54rem',
                    fontWeight: 900,
                    color: '#f59e0b',
                    letterSpacing: 0.4,
                  }}
                >
                  FADING
                </span>
              )}
            </motion.button>
          );
        })}
      </div>

      {view.phase === 'ROUND_OVER' && match.status === 'PLAYING' && amPlayer && (
        <PillButton
          variant="primary"
          onClick={() => socket.emit('duo:action', { type: 'NEXT_ROUND' })}
        >
          Next Round <ArrowRight size={15} />
        </PillButton>
      )}
    </div>
  );
}