import { BookOpen, EyeOff, Lock, Moon, Radio, ShieldCheck } from 'lucide-react';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

export interface GameModeMeta {
  id: string;
  title: string;
  tag: string;
  desc: string;
  available: boolean;
}

export const GAME_MODES: GameModeMeta[] = [
  {
    id: 'mafia',
    title: 'Nightfall: Mafia',
    tag: 'PLAYABLE NOW',
    desc: 'Day debates, secret night roles & isolated voice factions.',
    available: true,
  },
  {
    id: 'undercover',
    title: 'Undercover: Word Bluff',
    tag: 'PLAYABLE NOW',
    desc: 'Spot who got the odd secret word in 1-sentence voice clues.',
    available: true,
  },
  {
    id: 'avalon',
    title: 'Secret Council',
    tag: 'PLAYABLE NOW',
    desc: 'Assemble mission teams and uncover hidden saboteurs.',
    available: true,
  },
  {
    id: 'wavelength',
    title: 'Vibe Dial',
    tag: 'PLAYABLE NOW',
    desc: 'Argue where a clue sits on a dramatic spectrum.',
    available: true,
  },
];

function renderGameIcon(id: string) {
  if (id === 'mafia') return <Moon size={20} />;
  if (id === 'undercover') return <EyeOff size={20} />;
  if (id === 'avalon') return <ShieldCheck size={20} />;
  return <Radio size={20} />;
}

interface GameModeSelectorProps {
  selectedGame: string;
  onSelectGame: (game: GameModeMeta) => void;
  onOpenRules: () => void;
}

export function GameModeSelector({
  selectedGame,
  onSelectGame,
  onOpenRules,
}: GameModeSelectorProps) {
  return (
    <div style={{ marginTop: 20 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          gap: 8,
        }}
      >
        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)' }}>
          CHOOSE GAME MODE
        </span>
        <PillButton
          onClick={onOpenRules}
          style={{
            padding: '4px 11px',
            fontSize: '0.73rem',
            fontWeight: 800,
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          <BookOpen size={13} /> How to Play & Rules
        </PillButton>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 10,
        }}
      >
        {GAME_MODES.map((g) => {
          const active = selectedGame === g.id;
          return (
            <GlassCard
              key={g.id}
              interactive
              onClick={() => onSelectGame(g)}
              style={{
                padding: 14,
                textAlign: 'left',
                opacity: g.available ? 1 : 0.72,
                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  color: 'var(--accent)',
                }}
              >
                {renderGameIcon(g.id)}
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: g.available ? 'var(--accent)' : 'var(--bg-pill)',
                    color: g.available ? '#ffffff' : 'var(--text-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  {!g.available && <Lock size={10} />}
                  {g.tag}
                </span>
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem', marginTop: 8 }}>{g.title}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {g.desc}
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}