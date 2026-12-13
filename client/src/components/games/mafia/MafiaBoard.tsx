import { useEffect, useState } from 'react';
import {
  Clock,
  FastForward,
  FileText,
  LogOut,
  SkipForward,
  Trophy,
} from 'lucide-react';
import { DetectiveCaseEntry, GamePhaseSnapshot, MafiaClientView, RoomState } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';
import { clearActiveRoom } from '../../../socket/playerSession';
import { GlassCard } from '../../../ui/primitives/GlassCard';
import { PillButton } from '../../../ui/primitives/PillButton';
import { RoleRevealCard } from './RoleRevealCard';
import { ConductorConsole } from './ConductorConsole';
import { SkyArcBanner } from './SkyArcBanner';
import { MafiaPlayerGrid } from './MafiaPlayerGrid';
import { MafiaAlertsAndLog } from './MafiaAlertsAndLog';
import { DetectiveDossierModal } from './DetectiveDossierModal';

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
  const [activeDossier, setActiveDossier] = useState<DetectiveCaseEntry | null>(null);
  const [shownDossierRound, setShownDossierRound] = useState<number>(0);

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

  // Automatically pop open the Detective Dossier Stamp once per round on MORNING_REVEAL
  useEffect(() => {
    if (
      view.phase === 'MORNING_REVEAL' &&
      view.detectiveReport &&
      view.detectiveReport.round !== shownDossierRound
    ) {
      setShownDossierRound(view.detectiveReport.round);
      setActiveDossier(view.detectiveReport);
    }
  }, [view.phase, view.detectiveReport, shownDossierRound]);

  const nameOf = (id: string) =>
    view.players.find((p) => p.id === id)?.name ??
    room.players.find((p) => p.id === id)?.name ??
    'Player';

  const isHost = Boolean(room.players.find((p) => p.id === myId)?.isHost);

  const isMyNightTurn =
    view.isAlive &&
    ((view.phase === 'NIGHT_MAFIA' && view.myRole === 'MAFIA') ||
      (view.phase === 'NIGHT_DOCTOR' && view.myRole === 'DOCTOR') ||
      (view.phase === 'NIGHT_DETECTIVE' && view.myRole === 'DETECTIVE'));

  const canTarget = (targetId: string, targetAlive: boolean) => {
    if (!view.isAlive || !targetAlive || view.myRole === 'CONDUCTOR') return false;
    if (isMyNightTurn) {
      if (view.hasLockedNightAction) return false;
      if (view.phase === 'NIGHT_DOCTOR') return true;
      return targetId !== myId;
    }
    if (view.phase === 'DAY_VOTING') return targetId !== myId;
    return false;
  };

  const selectTarget = (targetId: string | null) => {
    if (view.phase === 'DAY_VOTING') {
      socket.emit('game:action', { type: 'DAY_VOTE', targetId });
    } else if (isMyNightTurn && !view.hasLockedNightAction) {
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

          {(isHost || view.myRole === 'CONDUCTOR') && view.phase !== 'GAME_OVER' && (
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

      <SkyArcBanner phase={view.phase} myRole={view.myRole} />

      <MafiaAlertsAndLog view={view} onReopenDossier={setActiveDossier} />

      {view.myRole === 'CONDUCTOR' && <ConductorConsole activeChannel={view.conductorChannel} />}

      {/* Winner Banner: Every Player Can Independently Return to Lobby */}
      {view.phase === 'GAME_OVER' && view.winner && (
        <GlassCard
          style={{
            padding: 24,
            marginBottom: 16,
            textAlign: 'center',
            borderColor: 'var(--accent)',
          }}
        >
          <Trophy size={34} color="var(--accent)" style={{ margin: '0 auto 8px' }} />
          <h2 style={{ fontSize: '1.65rem' }}>{view.winner} WINS!</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: '0.84rem' }}>
            All roles & secret role chats are now unlocked! Return to lobby when you’re ready for the next round.
          </p>
          <PillButton
            variant="primary"
            onClick={() => socket.emit('room:returnToLobby')}
            style={{ marginTop: 14 }}
          >
            Back to Lobby
          </PillButton>
        </GlassCard>
      )}

      <div style={{ marginBottom: 16 }}>
        <RoleRevealCard role={view.myRole} />
      </div>

      {/* Night Action Lock / Skip Chance Bar */}
      {isMyNightTurn && (
        <GlassCard
          style={{
            padding: '12px 16px',
            marginBottom: 14,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span style={{ fontSize: '0.82rem', fontWeight: 800 }}>
            {view.hasLockedNightAction
              ? view.selectedTargetId
                ? `🔒 Locked in: ${nameOf(view.selectedTargetId)}`
                : '🔒 Locked in: Skipped tonight’s action'
              : 'Choose 1 player below (locks immediately) or skip your chance:'}
          </span>
          {!view.hasLockedNightAction && (
            <PillButton onClick={() => selectTarget(null)} style={{ fontSize: '0.76rem' }}>
              <SkipForward size={14} /> Skip Chance
            </PillButton>
          )}
        </GlassCard>
      )}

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
          <PillButton type="submit" style={{ color: 'var(--accent)' }}>
            {willSaved ? 'Saved ✓' : 'Save Will'}
          </PillButton>
        </form>
      )}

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

      {view.phase === 'DAY_VOTING' && view.isAlive && view.myRole !== 'CONDUCTOR' && (
        <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'flex-end' }}>
          <PillButton
            variant={view.hasVotedToday && view.selectedTargetId === null ? 'primary' : 'pill'}
            onClick={() => selectTarget(null)}
          >
            Skip Vote (Abstain)
          </PillButton>
        </div>
      )}

      <MafiaPlayerGrid
        players={view.players}
        phase={view.phase}
        myId={myId}
        selectedTargetId={view.selectedTargetId}
        nameOf={nameOf}
        canTarget={canTarget}
        onSelectTarget={(id) => selectTarget(id)}
      />

      <DetectiveDossierModal report={activeDossier} onClose={() => setActiveDossier(null)} />
    </div>
  );
}