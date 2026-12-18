import { useState } from 'react';
import { DoorOpen, Lock, Plus, Sofa, Users, X } from 'lucide-react';
import { LoungeStateSnapshot, Player } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

interface FloorSwitcherBarProps {
  players: Player[];
  myId: string;
  amIHostOrAdmin: boolean;
  lounge: LoungeStateSnapshot;
}

const BOOTH_PRESETS = ['Side Gossip', 'Music Corner', 'Mafia Strat', 'Quiet Talk'];

export function FloorSwitcherBar({
  players,
  myId,
  amIHostOrAdmin,
  lounge,
}: FloorSwitcherBarProps) {
  const [creating, setCreating] = useState(false);
  const [boothName, setBoothName] = useState('');

  const mySpaceId = lounge.playerSpaces[myId] ?? 'MAIN';

  const getOccupants = (spaceId: string) =>
    players.filter((p) => (lounge.playerSpaces[p.id] ?? 'MAIN') === spaceId);

  const mainOccupants = getOccupants('MAIN');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = boothName.trim() || BOOTH_PRESETS[lounge.booths.length % BOOTH_PRESETS.length];
    socket.emit('lounge:createBooth', clean);
    setBoothName('');
    setCreating(false);
  };

  return (
    <GlassCard style={{ padding: '12px 16px', display: 'grid', gap: 10 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.73rem', fontWeight: 800, color: 'var(--accent)' }}>
          <DoorOpen size={14} /> HOUSE FLOORS · 0MS VOICE HOPPING
        </div>

        {lounge.booths.length < 4 && !creating && (
          <PillButton
            onClick={() => setCreating(true)}
            style={{ padding: '4px 11px', fontSize: '0.72rem', borderColor: 'var(--accent)', color: 'var(--accent)' }}
          >
            <Plus size={13} /> New Side Booth
          </PillButton>
        )}
      </div>

      {/* Inline New Booth Creator */}
      {creating && (
        <form onSubmit={handleCreate} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <input
            autoFocus
            maxLength={22}
            placeholder="Booth name (e.g. Tea Corner)..."
            value={boothName}
            onChange={(e) => setBoothName(e.target.value)}
            className="bloomm-pill"
            style={{ flex: 1, minWidth: 160, padding: '6px 12px', fontSize: '0.76rem', cursor: 'text' }}
          />
          <PillButton variant="primary" type="submit" style={{ padding: '6px 13px', fontSize: '0.75rem' }}>
            Open Booth
          </PillButton>
          <PillButton onClick={() => setCreating(false)} style={{ padding: '6px 10px', fontSize: '0.75rem' }}>
            Cancel
          </PillButton>
        </form>
      )}

      {/* Clickable Floor & Booth Chips */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {/* Main Lounge Space */}
        <button
          type="button"
          onClick={() => socket.emit('lounge:joinSpace', 'MAIN')}
          className="bloomm-pill"
          title={mainOccupants.map((p) => p.name).join(', ') || 'Empty'}
          style={{
            padding: '7px 13px',
            fontSize: '0.76rem',
            borderColor: mySpaceId === 'MAIN' ? 'var(--accent)' : 'var(--border-subtle)',
            background: mySpaceId === 'MAIN' ? 'var(--accent-soft)' : 'var(--bg-pill)',
            color: mySpaceId === 'MAIN' ? 'var(--accent)' : 'var(--text-primary)',
          }}
        >
          <Sofa size={14} />
          <span>Main Lounge</span>
          <span style={{ opacity: 0.85, fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
            <Users size={11} /> {mainOccupants.length}
          </span>
        </button>

        {/* Spawned Private Side Booths */}
        {lounge.booths.map((booth) => {
          const occupants = getOccupants(booth.id);
          const isHere = mySpaceId === booth.id;
          const canClose = amIHostOrAdmin || booth.createdBy === myId || occupants.length === 0;

          return (
            <div
              key={booth.id}
              className="bloomm-pill"
              style={{
                padding: '5px 10px 5px 12px',
                fontSize: '0.76rem',
                gap: 6,
                borderColor: isHere ? '#22c55e' : 'var(--border-subtle)',
                background: isHere ? 'rgba(34, 197, 94, 0.14)' : 'var(--bg-pill)',
              }}
            >
              <button
                type="button"
                onClick={() => socket.emit('lounge:joinSpace', booth.id)}
                title={occupants.length > 0 ? `Inside: ${occupants.map((p) => p.name).join(', ')}` : 'Empty booth — tap to enter'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  fontWeight: 800,
                  fontSize: 'inherit',
                  color: isHere ? '#22c55e' : 'var(--text-primary)',
                }}
              >
                <Lock size={12} />
                <span>{booth.name}</span>
                <span style={{ opacity: 0.8, fontSize: '0.7rem' }}>({occupants.length})</span>
              </button>

              {canClose && (
                <button
                  type="button"
                  onClick={() => socket.emit('lounge:closeBooth', booth.id)}
                  title="Close booth (moves members back to Main Lounge)"
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    display: 'grid',
                    placeItems: 'center',
                    padding: 2,
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Live Isolation Notice when inside a Side Booth */}
      {mySpaceId !== 'MAIN' && (
        <div style={{ fontSize: '0.74rem', color: '#22c55e', fontWeight: 700 }}>
          🔒 Private Booth Audio Active — you only hear & see cams of friends in this booth (House Chat stays shared).
        </div>
      )}
    </GlassCard>
  );
}