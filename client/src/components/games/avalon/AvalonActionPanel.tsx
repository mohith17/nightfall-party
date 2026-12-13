import {
  Crosshair,
  ShieldCheck,
  Skull,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  Users,
} from 'lucide-react';
import { AvalonClientView } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';
import { GlassCard } from '../../../ui/primitives/GlassCard';
import { PillButton } from '../../../ui/primitives/PillButton';

interface AvalonActionPanelProps {
  view: AvalonClientView;
  myId: string;
  amIHostOrConductor: boolean;
  nameOf: (id: string | null) => string;
}

export function AvalonActionPanel({
  view,
  myId,
  amIHostOrConductor,
  nameOf,
}: AvalonActionPanelProps) {
  const isLeader = view.leaderId === myId;
  const isOnMission = view.proposedTeamIds.includes(myId);
  const isEvil = view.myRole === 'SABOTEUR' || view.myRole === 'ASSASSIN';
  const isAssassin = view.assassinId === myId;

  return (
    <>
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
    </>
  );
}