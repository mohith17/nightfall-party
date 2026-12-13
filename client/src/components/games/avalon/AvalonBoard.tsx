import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crosshair,
  Eye,
  EyeOff,
  RotateCcw,
  ShieldCheck,
  Skull,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  Users,
} from 'lucide-react';
import { AvalonClientView, GamePhaseSnapshot, RoomState } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';
import { GlassCard } from '../../../ui/primitives/GlassCard';
import { PillButton } from '../../../ui/primitives/PillButton';
import { AvalonMissionTrack } from './AvalonMissionTrack';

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
  const nameOf = (id: string | null) =>
    room.players.find((p) => p.id === id)?.name ?? 'Player';

  const isLeader = view.leaderId === myId;
  const isOnMission = view.proposedTeamIds.includes(myId);
  const isEvil = view.myRole === 'SABOTEUR' || view.myRole === 'ASSASSIN';
  const isAssassin = view.assassinId === myId;

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 14px', display: 'grid', gap: 12 }}>
      {/* Top Bar */}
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

      {/* 5-Mission Track */}
      <AvalonMissionTrack
        missions={view.missions}
        loyalistScore={view.loyalistScore}
        saboteurScore={view.saboteurScore}
        rejectedProposalStreak={view.rejectedProposalStreak}
      />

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

      {/* Secret Allegiance & Oracle/Saboteur Intel Card */}
      {view.myRole !== 'CONDUCTOR' && (
        <GlassCard style={{ padding: 15, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              YOUR SECRET ALLEGIANCE
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, marginTop: 3 }}>
              {hideRole
                ? '••••••••'
                : view.myRole === 'ORACLE'
                  ? '🔮 ORACLE (LOYALIST)'
                  : view.myRole === 'ASSASSIN'
                    ? '🗡️ ASSASSIN (SABOTEUR)'
                    : view.myRole === 'SABOTEUR'
                      ? '💥 SABOTEUR'
                      : '🛡️ LOYALIST'}
            </div>
            {!hideRole && view.knownEvilIds.length > 0 && (
              <div style={{ fontSize: '0.76rem', color: '#fb7185', fontWeight: 700, marginTop: 4 }}>
                {view.myRole === 'ORACLE' ? 'Vision — Saboteurs are: ' : 'Fellow Saboteurs: '}
                {view.knownEvilIds.map((id) => nameOf(id)).join(', ')}
              </div>
            )}
          </div>

          <PillButton onClick={() => setHideRole((v) => !v)} style={{ padding: '7px 11px', fontSize: '0.76rem' }}>
            {hideRole ? <Eye size={14} /> : <EyeOff size={14} />}
            {hideRole ? 'Peek' : 'Hide'}
          </PillButton>
        </GlassCard>
      )}

      {/* Phase Action Panel: Team Proposal / Vote / Mission Card / Assassin Shot */}
      {view.phase === 'TEAM_PROPOSAL' && (
        <GlassCard style={{ padding: 15, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>
            <Users size={15} style={{ display: 'inline', marginRight: 6 }} />
            {isLeader
              ? `Select ${view.requiredTeamSize} operatives below (${view.proposedTeamIds.length}/${view.requiredTeamSize})`
              : `${nameOf(view.leaderId)} is nominating ${view.requiredTeamSize} operatives...`}
          </div>
          {isLeader && (
            <PillButton
              variant="primary"
              disabled={view.proposedTeamIds.length !== view.requiredTeamSize}
              onClick={() => socket.emit('game:action', { type: 'SUBMIT_TEAM' })}
            >
              Propose Squad
            </PillButton>
          )}
        </GlassCard>
      )}

      {view.phase === 'TEAM_VOTE' && view.myRole !== 'CONDUCTOR' && (
        <GlassCard style={{ padding: 15, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 800 }}>
            Squad: {view.proposedTeamIds.map((id) => nameOf(id)).join(', ')}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <PillButton
              variant={view.myTeamVote === true ? 'primary' : 'pill'}
              onClick={() => socket.emit('game:action', { type: 'VOTE_TEAM', approve: true })}
            >
              <ThumbsUp size={14} /> Approve
            </PillButton>
            <PillButton
              variant={view.myTeamVote === false ? 'primary' : 'pill'}
              onClick={() => socket.emit('game:action', { type: 'VOTE_TEAM', approve: false })}
            >
              <ThumbsDown size={14} /> Reject
            </PillButton>
          </div>
        </GlassCard>
      )}

      {view.phase === 'MISSION_ACTION' && isOnMission && (
        <GlassCard style={{ padding: 16, borderColor: 'var(--accent)', display: 'grid', gap: 10 }}>
          <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>
            You are on Mission {view.missionNumber}! Lock in your secret card:
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <PillButton
              variant={view.myMissionCard === true ? 'primary' : 'pill'}
              onClick={() => socket.emit('game:action', { type: 'PLAY_MISSION_CARD', success: true })}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              <ShieldCheck size={15} /> Mission Success
            </PillButton>
            {isEvil && (
              <PillButton
                variant={view.myMissionCard === false ? 'primary' : 'pill'}
                onClick={() => socket.emit('game:action', { type: 'PLAY_MISSION_CARD', success: false })}
                style={{ flex: 1, justifyContent: 'center', color: view.myMissionCard === false ? undefined : '#fb7185' }}
              >
                <Skull size={15} /> Sabotage!
              </PillButton>
            )}
          </div>
        </GlassCard>
      )}

      {view.phase === 'ASSASSIN_SHOT' && (
        <GlassCard style={{ padding: 15, borderColor: '#fb7185', background: 'rgba(225, 29, 72, 0.12)' }}>
          <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#fb7185' }}>
            <Crosshair size={15} style={{ display: 'inline', marginRight: 6 }} />
            {isAssassin
              ? 'YOU ARE THE ASSASSIN — Tap the player you think is the Oracle!'
              : `${nameOf(view.assassinId)} is aiming the Assassin's blade...`}
          </div>
        </GlassCard>
      )}

      {view.phase === 'GAME_OVER' && view.winner && (
        <GlassCard style={{ padding: 18, textAlign: 'center', borderColor: 'var(--accent)' }}>
          <Trophy size={28} color="var(--accent)" style={{ margin: '0 auto 6px' }} />
          <h3 style={{ fontSize: '1.35rem' }}>{view.winner} WIN!</h3>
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

      {/* Player Grid */}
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
                padding: 13,
                borderColor: p.onMissionTeam ? 'var(--accent)' : 'var(--border-subtle)',
                background: p.onMissionTeam ? 'var(--accent-soft)' : 'var(--bg-card)',
              }}
            >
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