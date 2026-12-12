import { Flame, Ghost } from 'lucide-react';
import { PartyStateSnapshot, Player } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { PillButton } from '../../ui/primitives/PillButton';

const GHOST_OMENS = ['BETRAYAL', 'LIAR', 'WATCH OUT', 'INNOCENT'];

interface SusMeterCardProps {
  players: Player[];
  myId: string;
  isGhost: boolean;
  party: PartyStateSnapshot;
}

export function SusMeterCard({ players, myId, isGhost, party }: SusMeterCardProps) {
  let hotSeatId: string | null = null;
  let maxSus = 0;
  for (const p of players) {
    const count = party.susVotes[p.id]?.length ?? 0;
    if (count > maxSus) {
      maxSus = count;
      hotSeatId = p.id;
    }
  }
  const hotSeatPlayer = hotSeatId ? players.find((p) => p.id === hotSeatId) : null;

  return (
    <>
      <div
        className="bloomm-card"
        style={{
          maxWidth: 640,
          margin: '12px auto 0',
          padding: '12px 16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-muted)' }}>
            👀 LIVE SUS METER (TAP TO CALL OUT)
          </span>
          {hotSeatPlayer && maxSus > 0 && (
            <span
              className="bloomm-pill"
              style={{
                background: 'rgba(225, 29, 72, 0.14)',
                color: '#e11d48',
                fontSize: '0.72rem',
                fontWeight: 800,
                padding: '3px 10px',
              }}
            >
              <Flame size={13} /> HOT SEAT: {hotSeatPlayer.name.toUpperCase()} ({maxSus})
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {players.map((p) => {
            const accusers = party.susVotes[p.id] ?? [];
            const iSuspect = accusers.includes(myId);
            const isHot = hotSeatId === p.id && accusers.length > 0;
            return (
              <PillButton
                key={p.id}
                disabled={p.id === myId}
                onClick={() => socket.emit('party:toggleSus', p.id)}
                style={{
                  padding: '5px 11px',
                  fontSize: '0.76rem',
                  fontWeight: isHot || iSuspect ? 800 : 600,
                  borderColor: isHot ? '#e11d48' : iSuspect ? 'var(--accent)' : 'var(--border-subtle)',
                  background: isHot ? 'rgba(225, 29, 72, 0.12)' : iSuspect ? 'var(--accent-soft)' : 'var(--bg-pill)',
                  opacity: p.id === myId ? 0.6 : 1,
                }}
              >
                <span>{p.name}</span>
                {accusers.length > 0 && <span>👀 {accusers.length}</span>}
              </PillButton>
            );
          })}
        </div>
      </div>

      {isGhost && (
        <div
          className="bloomm-card"
          style={{
            maxWidth: 640,
            margin: '10px auto 0',
            padding: '12px 16px',
            borderColor: '#818cf8',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', fontWeight: 800, color: '#6366f1' }}>
            <Ghost size={15} />
            {party.ghostHauntUsed
              ? 'GHOST HAUNT SPENT FOR THIS DAY'
              : 'POLTERGEIST HAUNT — SEND A 1-WORD OMEN TO THE LIVING'}
          </div>
          {!party.ghostHauntUsed && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              {GHOST_OMENS.map((omen) => {
                const picked = party.ghostOmenVotes[myId] === omen;
                return (
                  <PillButton
                    key={omen}
                    onClick={() => socket.emit('party:ghostVote', omen)}
                    style={{
                      padding: '5px 11px',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      borderColor: picked ? '#6366f1' : 'var(--border-subtle)',
                      background: picked ? 'rgba(99, 102, 241, 0.16)' : 'var(--bg-pill)',
                    }}
                  >
                    {omen}
                  </PillButton>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}