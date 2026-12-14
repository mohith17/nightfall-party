import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  SkipForward,
  Trophy,
  Vote,
} from 'lucide-react';
import { GamePhaseSnapshot, RoomState, UndercoverClientView } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';
import { GlassCard } from '../../../ui/primitives/GlassCard';
import { PillButton } from '../../../ui/primitives/PillButton';
import { FlipSecretCard } from '../../../ui/effects/FlipSecretCard';
import { DotMatrixText } from '../../../ui/effects/DotMatrixText';
import { TargetReticle } from '../../../ui/effects/TargetReticle';
import { UndercoverClueCircle } from './UndercoverClueCircle';

interface UndercoverBoardProps {
  room: RoomState;
  phase: GamePhaseSnapshot;
  gameView: unknown;
  myId: string;
}

export function UndercoverBoard({ room, phase, gameView, myId }: UndercoverBoardProps) {
  const view = gameView as UndercoverClientView | null;
  const [hideWord, setHideWord] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!phase.endsAt) return setSecondsLeft(0);
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((phase.endsAt! - Date.now()) / 1000)));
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

  const secretLabel =
    view.myRole === 'MR_WHITE' ? 'MR. WHITE (BLANK)' : view.myWord ?? '—';

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', padding: '16px 14px', display: 'grid', gap: 12 }}>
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
            <PillButton onClick={() => socket.emit('game:resetToLobby')} style={{ fontSize: '0.74rem', padding: '6px 10px' }}>
              <RotateCcw size={13} /> End
            </PillButton>
          )}
        </div>
      </GlassCard>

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

      {view.myRole !== 'CONDUCTOR' && (
        <FlipSecretCard
          isHidden={hideWord}
          onToggleHide={() => setHideWord((v) => !v)}
          backTitle="SECRET WORD CARD SEALED"
          backSubtitle="Tap Peek to flip your word card"
        >
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              YOUR SECRET WORD {view.myRole === 'MR_WHITE' ? '(BLANK CARD)' : ''}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: 4, letterSpacing: 0.4 }}>
              <DotMatrixText text={secretLabel} triggerKey={`${secretLabel}-${hideWord}`} />
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 3 }}>
              {view.myRole === 'MR_WHITE'
                ? 'Listen closely to clues and blend in without knowing the word!'
                : 'Give a clever 1-sentence clue—not too obvious, not too sus.'}
            </div>
          </div>
        </FlipSecretCard>
      )}

      <UndercoverClueCircle
        view={view}
        myId={myId}
        amIHostOrConductor={amIHostOrConductor}
        nameOf={nameOf}
      />

      {view.phase === 'DISCUSSION' && view.isAlive && view.myRole !== 'CONDUCTOR' && (
        <GlassCard style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>
            Ready to vote? ({view.discussionSkipCount}/{view.aliveCount} ready)
          </span>
          <PillButton
            disabled={view.hasSkippedDiscussion}
            onClick={() => socket.emit('game:action', { type: 'SKIP_DISCUSSION' })}
            style={{ fontSize: '0.76rem', borderColor: 'var(--accent)' }}
          >
            <SkipForward size={13} />
            {view.hasSkippedDiscussion ? 'Waiting for Squad...' : 'Vote Early'}
          </PillButton>
        </GlassCard>
      )}

      {view.phase === 'GAME_OVER' && (
        <GlassCard style={{ padding: 16, borderColor: 'var(--accent)', display: 'grid', gap: 8 }}>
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
            <PillButton variant="primary" onClick={() => socket.emit('game:resetToLobby')} style={{ justifyContent: 'center', marginTop: 4 }}>
              Play Again in Lobby
            </PillButton>
          )}
        </GlassCard>
      )}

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
            <GlassCard
              key={p.id}
              interactive={canVote}
              onClick={() => {
                if (canVote) socket.emit('game:action', { type: 'CAST_VOTE', targetId: p.id });
              }}
              style={{
                position: 'relative',
                padding: 13,
                opacity: p.isAlive ? 1 : 0.55,
                borderColor: isSelected ? 'var(--accent)' : isSpeaker ? '#16a34a' : 'var(--border-subtle)',
                background: isSelected ? 'var(--accent-soft)' : 'var(--bg-card)',
              }}
            >
              <TargetReticle active={canVote} locked={isSelected} />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                  {nameOf(p.id)} {p.id === myId ? '(You)' : ''}
                </span>
                {p.hasVoted && view.phase === 'VOTING' && <CheckCircle2 size={14} color="#16a34a" />}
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
            </GlassCard>
          );
        })}
      </div>

      {view.phase === 'VOTING' && view.isAlive && view.myRole !== 'CONDUCTOR' && (
        <PillButton
          active={view.selectedVoteTargetId === 'SKIP'}
          onClick={() => socket.emit('game:action', { type: 'CAST_VOTE', targetId: 'SKIP' })}
          style={{ justifyContent: 'center', padding: '10px 14px' }}
        >
          Skip Vote (Don’t Eliminate Anyone)
        </PillButton>
      )}
    </div>
  );
}