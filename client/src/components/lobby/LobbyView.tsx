import { Bot, Crown, EyeOff, Moon, Play, Radio, ShieldCheck, UserCheck, Zap } from 'lucide-react';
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

const SWITCHABLE_GAMES = [
  { id: 'mafia', label: 'Mafia', icon: <Moon size={13} /> },
  { id: 'undercover', label: 'Undercover', icon: <EyeOff size={13} /> },
  { id: 'avalon', label: 'Secret Council', icon: <ShieldCheck size={13} /> },
  { id: 'wavelength', label: 'Vibe Dial', icon: <Radio size={13} /> },
];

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
  const isMafia = room.gameId === 'mafia';

  const startLabel =
    room.gameId === 'undercover'
      ? 'Start Undercover'
      : room.gameId === 'avalon'
        ? 'Start Council'
        : room.gameId === 'wavelength'
          ? 'Start Vibe Dial'
          : 'Start Nightfall';

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 14px', display: 'grid', gap: 12 }}>
      <LobbyHeaderBar
        room={room}
        amIHost={amIHost}
        myName={me?.name ?? ''}
        onExitRoom={onExitRoom}
      />

      {/* In-Lobby Game Switcher (Host Switches Mode Without Leaving Room or Changing Theme) */}
      <GlassCard
        style={{
          padding: '11px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <span style={{ fontSize: '0.73rem', fontWeight: 800, color: 'var(--text-muted)' }}>
          {amIHost ? 'SWITCH GAME:' : 'SELECTED GAME:'}
        </span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {SWITCHABLE_GAMES.map((g) => {
            const active = room.gameId === g.id;
            return (
              <PillButton
                key={g.id}
                active={active}
                disabled={!amIHost}
                onClick={() => socket.emit('room:switchGame', g.id)}
                style={{
                  padding: '5px 11px',
                  fontSize: '0.75rem',
                  opacity: amIHost || active ? 1 : 0.72,
                }}
              >
                {g.icon} {g.label}
              </PillButton>
            );
          })}
        </div>
      </GlassCard>

      <GlassCard
        style={{
          padding: '14px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <PillButton
            active={room.conductorMode === 'SYSTEM'}
            disabled={!amIHost}
            onClick={() => socket.emit('room:updateSettings', { conductorMode: 'SYSTEM' })}
            style={{ padding: '6px 11px', fontSize: '0.75rem' }}
          >
            <Bot size={13} /> System Auto
          </PillButton>

          <PillButton
            active={room.conductorMode === 'HUMAN'}
            disabled={!amIHost}
            onClick={() => socket.emit('room:updateSettings', { conductorMode: 'HUMAN' })}
            style={{ padding: '6px 11px', fontSize: '0.75rem' }}
          >
            <UserCheck size={13} /> Human Host
          </PillButton>

          {room.conductorMode === 'HUMAN' && (
            <PillButton
              onClick={() => socket.emit('room:claimConductor')}
              style={{
                padding: '6px 11px',
                fontSize: '0.74rem',
                fontWeight: 800,
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              <Crown size={13} /> {me?.isConductor ? 'Conductor' : 'Claim Crown'}
            </PillButton>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', flexWrap: 'wrap' }}>
          {isMafia && (
            <PillButton
              active={activeMutator !== 'NONE'}
              onClick={onOpenChaosModal}
              style={{
                padding: '7px 12px',
                fontSize: '0.76rem',
                color: activeMutator !== 'NONE' ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              <Zap size={13} /> {CHAOS_LABELS[activeMutator]}
            </PillButton>
          )}

          {amIHost ? (
            <PillButton
              variant="primary"
              onClick={() => socket.emit('game:start')}
              style={{ padding: '8px 16px', fontSize: '0.82rem' }}
            >
              <Play size={14} /> {startLabel}
            </PillButton>
          ) : (
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Waiting for host...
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

      <div style={{ textAlign: 'center', fontSize: '0.73rem', color: 'var(--text-muted)' }}>
        Minimum 4 players to start · Up to {room.maxPlayers} players can join using code <strong>{room.code}</strong>
      </div>
    </div>
  );
}