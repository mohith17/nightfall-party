import { useState } from 'react';
import { BookOpen, EyeOff, Moon, Radio, ShieldCheck, Swords, Users } from 'lucide-react';
import { DuoGameId } from '@nightfall/shared';
import { DUO_GAMES } from '../../config/duoCatalog';
import { PillButton } from '../../ui/primitives/PillButton';

export interface GameModeMeta {
  id: string;
  title: string;
  desc: string;
  badge: string;
  available: boolean;
  icon: JSX.Element;
}

export const GAME_MODES: GameModeMeta[] = [
  {
    id: 'mafia',
    title: 'Nightfall: Mafia',
    desc: 'Day debates, secret night roles & isolated voice factions.',
    badge: 'PLAYABLE NOW',
    available: true,
    icon: <Moon size={18} />,
  },
  {
    id: 'undercover',
    title: 'Undercover: Word Bluff',
    desc: 'Spot who got the odd secret word in 1-sentence voice clues.',
    badge: 'PLAYABLE NOW',
    available: true,
    icon: <EyeOff size={18} />,
  },
  {
    id: 'avalon',
    title: 'Secret Council',
    desc: 'Assemble mission teams and uncover hidden saboteurs.',
    badge: 'PLAYABLE NOW',
    available: true,
    icon: <ShieldCheck size={18} />,
  },
  {
    id: 'wavelength',
    title: 'Vibe Dial',
    desc: 'Argue where a clue sits on a dramatic spectrum.',
    badge: 'PLAYABLE NOW',
    available: true,
    icon: <Radio size={18} />,
  },
];

interface GameModeSelectorProps {
  selectedGame: string;
  onSelectGame: (game: GameModeMeta) => void;
  onOpenRules: () => void;
  selectedDuo?: DuoGameId | null;
  onSelectDuo?: (duoId: DuoGameId | null) => void;
}

export function GameModeSelector({
  selectedGame,
  onSelectGame,
  onOpenRules,
  selectedDuo = null,
  onSelectDuo,
}: GameModeSelectorProps) {
  const [category, setCategory] = useState<'SQUAD' | 'DUO'>(selectedDuo ? 'DUO' : 'SQUAD');

  return (
    <div style={{ marginTop: 18, display: 'grid', gap: 10 }}>
      {/* Squad (4-15) | Duo (2P) Option A Switcher */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <PillButton
            active={category === 'SQUAD'}
            onClick={() => {
              setCategory('SQUAD');
              onSelectDuo?.(null);
            }}
            style={{ padding: '5px 11px', fontSize: '0.73rem' }}
          >
            <Users size={13} /> Squad (4–15)
          </PillButton>
          <PillButton
            active={category === 'DUO'}
            onClick={() => {
              setCategory('DUO');
              onSelectDuo?.(selectedDuo ?? 'mind-meld');
            }}
            style={{ padding: '5px 11px', fontSize: '0.73rem' }}
          >
            <Swords size={13} /> Duo (2P)
          </PillButton>
        </div>

        {category === 'SQUAD' && (
          <PillButton onClick={onOpenRules} style={{ padding: '5px 11px', fontSize: '0.73rem' }}>
            <BookOpen size={13} /> Rules
          </PillButton>
        )}
      </div>

      {category === 'SQUAD' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
          {GAME_MODES.map((g) => {
            const active = selectedGame === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectGame(g)}
                className="bloomm-card"
                style={{
                  padding: 13,
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  background: active ? 'var(--accent-soft)' : 'var(--bg-pill)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--accent)' }}>
                  {g.icon}
                  <span
                    className="bloomm-pill"
                    style={{
                      padding: '2px 8px',
                      fontSize: '0.62rem',
                      fontWeight: 800,
                      background: 'var(--accent)',
                      color: '#fff',
                    }}
                  >
                    {g.badge}
                  </span>
                </div>
                <div style={{ fontWeight: 900, fontSize: '0.9rem' }}>{g.title}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{g.desc}</div>
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
            Open a 2-player Lounge instantly — tap <strong>⚔️ Duel</strong> on your friend inside (or let extra friends join & spectate live!).
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
            {DUO_GAMES.map((d) => {
              const active = selectedDuo === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  disabled={!d.available}
                  onClick={() => onSelectDuo?.(d.id)}
                  className="bloomm-card"
                  style={{
                    padding: 13,
                    textAlign: 'left',
                    cursor: d.available ? 'pointer' : 'not-allowed',
                    opacity: d.available ? 1 : 0.6,
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    background: active ? 'var(--accent-soft)' : 'var(--bg-pill)',
                    display: 'grid',
                    gap: 5,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '1.1rem' }}>{d.emoji}</span>
                    <span
                      className="bloomm-pill"
                      style={{
                        padding: '2px 8px',
                        fontSize: '0.62rem',
                        fontWeight: 800,
                        background: d.available ? 'var(--accent)' : 'var(--bg-card)',
                        color: d.available ? '#fff' : 'var(--text-muted)',
                      }}
                    >
                      {d.available ? '2P LIVE' : 'SPRINT 6B'}
                    </span>
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '0.88rem' }}>{d.title}</div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', lineHeight: 1.38 }}>{d.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}