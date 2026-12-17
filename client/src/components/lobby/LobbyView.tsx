import { Bot, Clock, Crown, Globe, Lock, Play, Shield, UserCheck, Users, Zap } from 'lucide-react';
import { ChaosMutatorId, RoomState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';
import { LobbyHeaderBar } from './LobbyHeaderBar';
import { DeckConfigCard } from './DeckConfigCard';
import { PlayerRosterGrid } from './PlayerRosterGrid';

interface LobbyViewProps {
  room: RoomState;
  myId: string;
  mySpeaking: boolean;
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
  myId,
  mySpeaking,
  activeMutator,
  onOpenChaosModal,
  onExitRoom,
}: LobbyViewProps) {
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
          {/* Admin Override: Verified "mohh" can claim Host role if needed */}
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

      <PlayerRosterGrid
        players={room.players}
        maxPlayers={room.maxPlayers}
        myId={myId}
        amIHost={amIHost}
        mySpeaking={mySpeaking}
      />

      <div style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        Minimum 4 players to start · Up to {room.maxPlayers} players can join using code <strong>{room.code}</strong>
      </div>
    </div>
  );
}