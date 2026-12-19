import { useEffect, useState } from 'react';
import { Lock, Sofa, Swords, X } from 'lucide-react';
import { DuoGameId, Player } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { DUO_GAMES } from '../../config/duoCatalog';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

interface DuoChallengeModalProps {
  target: Player | null;
  onClose: () => void;
}

export function DuoChallengeModal({ target, onClose }: DuoChallengeModalProps) {
  const [selectedGame, setSelectedGame] = useState<DuoGameId>(
    () => (sessionStorage.getItem('afterhours_pref_duo') as DuoGameId) || 'mind-meld'
  );
  const [privateBooth, setPrivateBooth] = useState(false);

  useEffect(() => {
    if (target) {
      const pref = sessionStorage.getItem('afterhours_pref_duo') as DuoGameId | null;
      if (pref && DUO_GAMES.some((g) => g.id === pref && g.available)) {
        setSelectedGame(pref);
      }
      setPrivateBooth(false);
    }
  }, [target]);

  const sendChallenge = () => {
    if (!target) return;
    socket.emit('duo:challenge', {
      targetId: target.id,
      gameId: selectedGame,
      privateBooth,
    });
    onClose();
  };

  return (
    <ModalShell open={Boolean(target)} onClose={onClose} maxWidth={500} zIndex={94}>
      {target && (
        <div style={{ display: 'grid', gap: 12, width: '100%', minWidth: 0 }}>
          {/* Header with guaranteed-visible X close button */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                fontWeight: 900,
                fontSize: '0.92rem',
                color: 'var(--accent)',
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <Swords size={17} style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                CHALLENGE {target.name.toUpperCase()}
              </span>
            </div>
            <PillButton onClick={onClose} style={{ padding: '5px 8px', flexShrink: 0 }}>
              <X size={15} />
            </PillButton>
          </div>

          {/* Scrollable 5-Game Picker */}
          <div
            style={{
              display: 'grid',
              gap: 7,
              maxHeight: '46dvh',
              overflowY: 'auto',
              paddingRight: 2,
              minWidth: 0,
            }}
          >
            {DUO_GAMES.map((g) => {
              const active = selectedGame === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  disabled={!g.available}
                  onClick={() => setSelectedGame(g.id)}
                  className="bloomm-card"
                  style={{
                    width: '100%',
                    minWidth: 0,
                    padding: '10px 12px',
                    textAlign: 'left',
                    whiteSpace: 'normal',
                    cursor: g.available ? 'pointer' : 'not-allowed',
                    opacity: g.available ? 1 : 0.55,
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    background: active ? 'var(--accent-soft)' : 'var(--bg-pill)',
                    display: 'grid',
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    <span style={{ fontWeight: 900, fontSize: '0.86rem' }}>
                      {g.emoji} {g.title}
                    </span>
                    <span
                      className="bloomm-pill"
                      style={{
                        padding: '2px 8px',
                        fontSize: '0.62rem',
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      {g.vibe}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', lineHeight: 1.38 }}>
                    {g.desc}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Responsive Stage vs Private Booth Switch (Never Overflows!) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: 8,
              width: '100%',
            }}
          >
            <PillButton
              active={!privateBooth}
              onClick={() => setPrivateBooth(false)}
              style={{ justifyContent: 'center', fontSize: '0.75rem', width: '100%', padding: '8px 10px' }}
            >
              <Sofa size={14} /> Public Stage
            </PillButton>
            <PillButton
              active={privateBooth}
              onClick={() => setPrivateBooth(true)}
              style={{
                justifyContent: 'center',
                fontSize: '0.75rem',
                width: '100%',
                padding: '8px 10px',
                borderColor: privateBooth ? '#22c55e' : undefined,
              }}
            >
              <Lock size={14} /> Private Booth
            </PillButton>
          </div>

          <PillButton
            variant="primary"
            onClick={sendChallenge}
            style={{ justifyContent: 'center', width: '100%', padding: '10px 16px' }}
          >
            <Swords size={15} /> Send Duel Challenge
          </PillButton>
        </div>
      )}
    </ModalShell>
  );
}