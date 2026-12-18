import { useState } from 'react';
import { Bot, Clock, Crown, Gamepad2, Globe, Lock, Play, Shield, Sofa, UserCheck, Users, Zap } from 'lucide-react';
import { ChaosMutatorId, LoungeStateSnapshot, RoomState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { FEATURES } from '../../config/featureRegistry';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';
import { SafeBoundary } from '../../ui/primitives/SafeBoundary';
import { LobbyHeaderBar } from './LobbyHeaderBar';
import { DeckConfigCard } from './DeckConfigCard';
import { PlayerRosterGrid } from './PlayerRosterGrid';
import { FloorSwitcherBar } from '../lounge/FloorSwitcherBar';
import { SyncedJukeboxCard } from '../lounge/SyncedJukeboxCard';
import { IcebreakerDeckCard } from '../lounge/IcebreakerDeckCard';

interface LobbyViewProps {
  room: RoomState;
  lounge: LoungeStateSnapshot;
  myId: string;
  mySpeaking: boolean;
  speakingIds?: string[]; // Live speaking player IDs for Flex Aura rings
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
  myId,
  mySpeaking,
  speakingIds = [], // Destructure so PlayerRosterGrid can highlight active speakers
  activeMutator,
  onOpenChaosModal,
  onExitRoom,
}: LobbyViewProps) {
  // Default to Chill Lounge when opened via "Go to Lounge", otherwise Game Setup
  const [activeTab, setActiveTab] = useState<'LOUNGE' | 'GAME'>(() =>
    FEATURES.chillLounge && room.startedInLounge ? 'LOUNGE' : 'GAME'
  );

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
    <div style={{ maxWidth: 860, margin: '0 auto', padding: '20px 16px', display: 'grid', gap: 14 }}>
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

      {/* Room-under-Room Side Booths & Floor Switcher */}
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

      {/* Chill Lounge vs Game Setup Mode Switch */}
      {FEATURES.chillLounge && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <PillButton
            active={activeTab === 'LOUNGE'}
            onClick={() => setActiveTab('LOUNGE')}
            style={{ justifyContent: 'center', padding: '10px 14px', fontSize: '0.82rem' }}
          >
            <Sofa size={15} /> Chill Lounge (Music & Cards)
          </PillButton>
          <PillButton
            active={activeTab === 'GAME'}
            onClick={() => setActiveTab('GAME')}
            style={{ justifyContent: 'center', padding: '10px 14px', fontSize: '0.82rem' }}
          >
            <Gamepad2 size={15} /> Game Setup ({room.gameId.toUpperCase()})
          </PillButton>
        </div>
      )}

      {/* Keep Jukebox mounted across both tabs (collapses to mini-bar on Game Setup so music keeps playing!) */}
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
              padding: '16px 20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto', flexWrap: 'wrap' }}>
              {amIAdmin && !amIHost && (
                <PillButton
                  onClick={() => socket.emit('admin:claimHost')}
                  style={{ fontSize: '0.76rem', borderColor: '#f59e0b', color: '#f59e0b', fontWeight: 800 }}
                >
                  <Shield size={14} /> Claim Host
                </PillButton>
              )}

              {amIHost && (
                <PillButton
                  active={room.isPublic}
                  onClick={() => socket.emit('room:setPublic', !room.isPublic)}
                  title="Toggle whether this room appears on the /hub Live Lounges directory"
                  style={{ fontSize: '0.76rem' }}
                >
                  {room.isPublic ? <Globe size={14} color="var(--accent)" /> : <Lock size={14} />}
                  {room.isPublic ? 'Public Hub' : 'Private'}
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
      />

      <div style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        Minimum 4 players to start · Up to {room.maxPlayers} players can join using code <strong>{room.code}</strong>
      </div>
    </div>
  );
}