import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { AvalonClientView, GamePhaseSnapshot, RoomState } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';
import { GlassCard } from '../../../ui/primitives/GlassCard';
import { PillButton } from '../../../ui/primitives/PillButton';
import { FlipSecretCard } from '../../../ui/effects/FlipSecretCard';
import { DotMatrixText } from '../../../ui/effects/DotMatrixText';
import { TargetReticle } from '../../../ui/effects/TargetReticle';
import { AvalonMissionTrack } from './AvalonMissionTrack';
import { AvalonActionPanel } from './AvalonActionPanel';

interface AvalonBoardProps {
  room: RoomState;
  phase: GamePhaseSnapshot;
  gameView: unknown;
  myId: string;
}

export function AvalonBoard({ room, phase, gameView, myId }: AvalonBoardProps) {
  const view = gameView as AvalonClientView | null;
  const [hideRole, setHideRole] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!phase.endsAt) return setSecondsLeft(0);
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((phase.endsAt! - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 350);
    return () => window.clearInterval(id);
  }, [phase.endsAt]);

  if (!view) return null;

  const amIHostOrConductor = room.players.some(
    (p) => p.id === myId && (p.isHost || p.isConductor)
  );
  const nameOf = (id: string | null) =>
    room.players.find((p) => p.id === id)?.name ?? 'Player';

  const isLeader = view.leaderId === myId;
  const isAssassin = view.assassinId === myId;

  const roleTitle =
    view.myRole === 'ORACLE'
      ? 'ORACLE (LOYALIST)'
      : view.myRole === 'ASSASSIN'
        ? 'ASSASSIN (SABOTEUR)'
        : view.myRole === 'SABOTEUR'
          ? 'SABOTEUR'
          : 'LOYALIST';

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 14px', display: 'grid', gap: 12 }}>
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
            SECRET COUNCIL · MISSION {view.missionNumber} OF 5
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

      <AvalonMissionTrack
        missions={view.missions}
        loyalistScore={view.loyalistScore}
        saboteurScore={view.saboteurScore}
        rejectedProposalStreak={view.rejectedProposalStreak}
      />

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
          isHidden={hideRole}
          onToggleHide={() => setHideRole((v) => !v)}
          backTitle="COUNCIL ALLEGIANCE SEALED"
          backSubtitle="Tap Peek to flip your faction card"
        >
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              YOUR SECRET ALLEGIANCE
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, marginTop: 3 }}>
              <DotMatrixText text={roleTitle} triggerKey={`${roleTitle}-${hideRole}`} />
            </div>
            {view.knownEvilIds.length > 0 && (
              <div style={{ fontSize: '0.76rem', color: '#fb7185', fontWeight: 700, marginTop: 4 }}>
                {view.myRole === 'ORACLE' ? 'Vision — Saboteurs are: ' : 'Fellow Saboteurs: '}
                {view.knownEvilIds.map((id) => nameOf(id)).join(', ')}
              </div>
            )}
          </div>
        </FlipSecretCard>
      )}

      <AvalonActionPanel
        view={view}
        myId={myId}
        amIHostOrConductor={amIHostOrConductor}
        nameOf={nameOf}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        {view.players.map((p) => {
          const canNominate = view.phase === 'TEAM_PROPOSAL' && isLeader;
          const canSnipe = view.phase === 'ASSASSIN_SHOT' && isAssassin && p.role === 'UNKNOWN';
          const clickable = canNominate || canSnipe;

          return (
            <GlassCard
              key={p.id}
              interactive={clickable}
              onClick={() => {
                if (canNominate) socket.emit('game:action', { type: 'TOGGLE_NOMINEE', targetId: p.id });
                else if (canSnipe) socket.emit('game:action', { type: 'ASSASSIN_GUESS', targetId: p.id });
              }}
              style={{
                position: 'relative',
                padding: 13,
                borderColor: p.onMissionTeam ? 'var(--accent)' : 'var(--border-subtle)',
                background: p.onMissionTeam ? 'var(--accent-soft)' : 'var(--bg-card)',
              }}
            >
              <TargetReticle
                active={clickable}
                locked={p.onMissionTeam}
                color={canSnipe ? '#fb7185' : 'var(--accent)'}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                  {nameOf(p.id)} {p.id === myId ? '(You)' : ''}
                </span>
                {p.onMissionTeam && <CheckCircle2 size={14} color="var(--accent)" />}
              </div>

              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 4 }}>
                {p.id === view.leaderId ? '👑 Leader · ' : ''}
                {p.role !== 'UNKNOWN' ? p.role : 'Council Member'}
              </div>

              {p.lastVoteApprove !== null && (
                <div style={{ marginTop: 6, fontSize: '0.72rem', fontWeight: 800, color: p.lastVoteApprove ? '#38bdf8' : '#fb7185' }}>
                  {p.lastVoteApprove ? '👍 Approved' : '👎 Rejected'}
                </div>
              )}
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}