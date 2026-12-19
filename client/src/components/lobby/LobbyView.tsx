import { useState } from 'react';
import { Bot, Clock, Crown, Eye, Gamepad2, Play, Shield, Sofa, UserCheck, Users, Zap } from 'lucide-react';
import { ChaosMutatorId, DuoSpaceSnapshot, LoungeStateSnapshot, Player, RoomState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { FEATURES } from '../../config/featureRegistry';
import { getDuoMeta } from '../../config/duoCatalog';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';
import { SafeBoundary } from '../../ui/primitives/SafeBoundary';
import { LobbyHeaderBar } from './LobbyHeaderBar';
import { DeckConfigCard } from './DeckConfigCard';
import { PlayerRosterGrid } from './PlayerRosterGrid';
import { FloorSwitcherBar } from '../lounge/FloorSwitcherBar';
import { SyncedJukeboxCard } from '../lounge/SyncedJukeboxCard';
import { IcebreakerDeckCard } from '../lounge/IcebreakerDeckCard';
import { DuoArenaCard } from '../duo/DuoArenaCard';
import { DuoChallengeModal } from '../duo/DuoChallengeModal';
import { IncomingChallengeBanner } from '../duo/IncomingChallengeBanner';

interface LobbyViewProps {
  room: RoomState;
  lounge: LoungeStateSnapshot;
  duo?: DuoSpaceSnapshot;
  myId: string;
  mySpeaking: boolean;
  speakingIds?: string[];
  activeMutator: ChaosMutatorId;
  onOpenChaosModal: () => void;
  onExitRoom: () => void;
}

const CHAOS_LABELS: Record<ChaosMutatorId, string> = {
  NONE: 'Chaos Mods',
  JESTER: '🃏 Secret Jester',
  PASS_THE_MIC: '🎙️ Pass the Mic',
  ANONYMOUS_WHISPER: '🕵️ Anon Whisper',
  KARMA_TRAP: '💣 Karma Trap',
};

export function LobbyView({
  room,
  lounge,
  duo,
  myId,
  mySpeaking,
  speakingIds = [],
  activeMutator,
  onOpenChaosModal,
  onExitRoom,
}: LobbyViewProps) {
  const [activeTab, setActiveTab] = useState<'LOUNGE' | 'GAME'>(() =>
    FEATURES.chillLounge && room.startedInLounge ? 'LOUNGE' : 'GAME'
  );
  const [challengeTarget, setChallengeTarget] = useState<Player | null>(null);

  const me = room.players.find((p) => p.id === myId);
  const amIHost = Boolean(me?.isHost);
  const amIAdmin = Boolean(me?.isAdmin);
  const isMafia = room.gameId === 'mafia';

  const pendingReturn = room.players.filter((p) => p.isConnected && p.readyInLobby === false);
  const canStart = pendingReturn.length === 0;

  const startLabel =
    room.gameId === 'undercover'
      ? 'Start Undercover'
      : room.gameId === 'avalon'
        ? 'Start Council'
        : room.gameId === 'wavelength'
          ? 'Start Vibe Dial'
          : 'Start Nightfall';

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '16px 14px', display: 'grid', gap: 12 }}>
      <LobbyHeaderBar
        room={room}
        amIHost={amIHost}
        myName={me?.name ?? ''}
        onExitRoom={onExitRoom}
      />

      {pendingReturn.length > 0 && (
        <GlassCard
          style={{
            padding: '13px 18px',
            borderColor: '#f59e0b',
            background: 'rgba(245, 158, 11, 0.14)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span style={{ fontSize: '0.84rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={15} color="#d97706" />
            Waiting for {pendingReturn.map((p) => p.name).join(', ')} to return from post-game...
          </span>

          {amIHost && (
            <PillButton
              onClick={() => socket.emit('room:bringAllToLobby')}
              style={{ padding: '6px 12px', fontSize: '0.78rem', fontWeight: 800, borderColor: '#d97706' }}
            >
              <Users size={14} /> Bring All
            </PillButton>
          )}
        </GlassCard>
      )}

      {FEATURES.sideBooths && (
        <SafeBoundary name="FloorSwitcherBar" fallback={null}>
          <FloorSwitcherBar
            players={room.players}
            myId={myId}
            amIHostOrAdmin={amIHost || amIAdmin}
            lounge={lounge}
          />
        </SafeBoundary>
      )}

      {/* Live Incoming / Outgoing 2-Player Duel Challenges */}
      {duo && (
        <IncomingChallengeBanner
          incoming={duo.incomingChallenges}
          outgoing={duo.outgoingChallenge}
        />
      )}

      {/* Active Space-Scoped Duo Table (Plays live for the 2 duelists, Spectates spoiler-free for everyone else in this space!) */}
      {duo?.activeMatch && <DuoArenaCard match={duo.activeMatch} myId={myId} />}

      {/* Live Duels Happening in Other Booths — 1-Tap Hop & Spectate */}
      {duo && duo.otherSpaceMatches.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {duo.otherSpaceMatches.map((m) => (
            <button
              key={m.spaceId}
              type="button"
              onClick={() => socket.emit('lounge:joinSpace', m.spaceId)}
              className="bloomm-pill"
              style={{ padding: '5px 11px', fontSize: '0.72rem', borderColor: '#38bdf8', color: '#38bdf8' }}
            >
              <Eye size={12} /> Watch {m.playerNames[0]} vs {m.playerNames[1]} ({getDuoMeta(m.gameId).emoji} in {m.spaceName})
            </button>
          ))}
        </div>
      )}

      {FEATURES.chillLounge && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            type="button"
            className="ah-tab-glass"
            data-active={activeTab === 'LOUNGE'}
            onClick={() => setActiveTab('LOUNGE')}
          >
            <Sofa size={15} /> Chill Lounge
          </button>
          <button
            type="button"
            className="ah-tab-glass"
            data-active={activeTab === 'GAME'}
            onClick={() => setActiveTab('GAME')}
          >
            <Gamepad2 size={15} /> Squad ({room.gameId.toUpperCase()})
          </button>
        </div>
      )}

      {FEATURES.chillLounge && (activeTab === 'LOUNGE' || Boolean(lounge.jukebox.videoId)) && (
        <SafeBoundary name="SyncedJukeboxCard" fallback={null}>
          <SyncedJukeboxCard jukebox={lounge.jukebox} compact={activeTab === 'GAME'} />
        </SafeBoundary>
      )}

      {FEATURES.chillLounge && activeTab === 'LOUNGE' ? (
        <SafeBoundary name="IcebreakerDeckCard" fallback={null}>
          <IcebreakerDeckCard card={lounge.icebreaker} />
        </SafeBoundary>
      ) : (
        <>
          <GlassCard
            style={{
              padding: '15px 18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <PillButton
                active={room.conductorMode === 'SYSTEM'}
                disabled={!amIHost}
                onClick={() => socket.emit('room:updateSettings', { conductorMode: 'SYSTEM' })}
              >
                <Bot size={15} /> System Auto
              </PillButton>

              <PillButton
                active={room.conductorMode === 'HUMAN'}
                disabled={!amIHost}
                onClick={() => socket.emit('room:updateSettings', { conductorMode: 'HUMAN' })}
              >
                <UserCheck size={15} /> Human Host
              </PillButton>

              {room.conductorMode === 'HUMAN' && (
                <PillButton
                  onClick={() => socket.emit('room:claimConductor')}
                  style={{ fontWeight: 800, borderColor: 'var(--accent)', color: 'var(--accent)' }}
                >
                  <Crown size={15} /> {me?.isConductor ? 'Conductor' : 'Claim Crown'}
                </PillButton>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', flexWrap: 'wrap' }}>
              {amIAdmin && !amIHost && (
                <PillButton
                  onClick={() => socket.emit('admin:claimHost')}
                  style={{ fontSize: '0.76rem', borderColor: '#f59e0b', color: '#f59e0b', fontWeight: 800 }}
                >
                  <Shield size={14} /> Claim Host
                </PillButton>
              )}

              {isMafia && (
                <PillButton
                  active={activeMutator !== 'NONE'}
                  onClick={onOpenChaosModal}
                  style={{ color: activeMutator !== 'NONE' ? 'var(--accent)' : 'var(--text-primary)' }}
                >
                  <Zap size={15} /> {CHAOS_LABELS[activeMutator]}
                </PillButton>
              )}

              {amIHost ? (
                <PillButton
                  variant="primary"
                  disabled={!canStart}
                  onClick={() => socket.emit('game:start')}
                  style={{ opacity: canStart ? 1 : 0.5 }}
                >
                  <Play size={15} /> {startLabel}
                </PillButton>
              ) : (
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  {canStart ? 'Waiting for host...' : 'Waiting for players to return...'}
                </span>
              )}
            </div>
          </GlassCard>

          <DeckConfigCard room={room} amIHost={amIHost} />
        </>
      )}

      <PlayerRosterGrid
        players={room.players}
        maxPlayers={room.maxPlayers}
        myId={myId}
        amIHost={amIHost}
        mySpeaking={mySpeaking}
        speakingIds={speakingIds}
        onChallengePlayer={(player) => setChallengeTarget(player)}
      />

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <span
          className="bloomm-pill"
          style={{
            fontSize: '0.74rem',
            color: 'var(--text-muted)',
            background: 'var(--bg-card)',
            backdropFilter: 'blur(14px)',
            cursor: 'default',
          }}
        >
          Tap ⚔️ Duel on any friend for 2P games · 4+ players for Squad mode · Code{' '}
          <strong style={{ color: 'var(--text-primary)' }}>{room.code}</strong>
        </span>
      </div>

      <DuoChallengeModal target={challengeTarget} onClose={() => setChallengeTarget(null)} />
    </div>
  );
}