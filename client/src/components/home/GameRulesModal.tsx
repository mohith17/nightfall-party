import { useEffect, useState } from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';
import { PlatformGuideTabs } from './PlatformGuideTabs';

interface GameMeta {
  id: string;
  title: string;
  subtitle: string;
  players: string;
}

const GAME_META: Record<string, GameMeta> = {
  mafia: {
    id: 'mafia',
    title: 'Nightfall: Mafia',
    subtitle: 'Day debates, secret night roles & isolated voice factions.',
    players: '4–15 Players',
  },
  undercover: {
    id: 'undercover',
    title: 'Undercover: Word Bluff',
    subtitle: 'Spot who got the odd secret word in 1-sentence voice clues.',
    players: '4–15 Players',
  },
  avalon: {
    id: 'avalon',
    title: 'Secret Council',
    subtitle: 'Assemble mission teams and uncover hidden saboteurs.',
    players: '4–10 Players',
  },
  wavelength: {
    id: 'wavelength',
    title: 'Vibe Dial',
    subtitle: 'Argue where a clue sits on a dramatic spectrum.',
    players: '4–15 Players',
  },
};

interface GameRulesModalProps {
  gameId: string | null;
  onClose: () => void;
}

type GuideTab = 'SELECTED' | 'MAFIA_FULL' | 'LOBBY_HOST' | 'VOICE_CHAT';

export function GameRulesModal({ gameId, onClose }: GameRulesModalProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>('SELECTED');

  useEffect(() => {
    if (gameId) setActiveTab('SELECTED');
  }, [gameId]);

  const game = (gameId && GAME_META[gameId]) || GAME_META.mafia;

  return (
    <ModalShell open={Boolean(gameId)} onClose={onClose} maxWidth={540} zIndex={85}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: 'var(--accent)' }}>
          <BookOpen size={18} /> ARENA GUIDE & FEATURES
        </div>
        <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
          <X size={15} />
        </PillButton>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            { id: 'SELECTED', label: `🎮 ${game.title}` },
            { id: 'MAFIA_FULL', label: '🌙 Mafia Guide' },
            { id: 'LOBBY_HOST', label: '👑 Host & Lobby' },
            { id: 'VOICE_CHAT', label: '🎙️ Audio & Chat' },
          ] as const
        ).map((t) => (
          <PillButton
            key={t.id}
            active={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            style={{ padding: '5px 10px', fontSize: '0.73rem', fontWeight: 800 }}
          >
            {t.label}
          </PillButton>
        ))}
      </div>

      {activeTab !== 'SELECTED' ? (
        <PlatformGuideTabs tab={activeTab} />
      ) : (
        <>
          <div>
            <h3 style={{ fontSize: '1.2rem' }}>{game.title}</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
              {game.subtitle} · {game.players}
            </p>
          </div>

          {game.id === 'mafia' ? (
            <>
              <div style={{ padding: 12, borderRadius: 16, background: 'var(--bg-pill)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
                  🔄 HOW EVERY ROUND FLOWS
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: '0.76rem', fontWeight: 800 }}>
                  <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🌙 1. Night Roles</span>
                  <span>→</span>
                  <span className="bloomm-pill" style={{ padding: '4px 9px' }}>✍️ 2. 10s Last Will</span>
                  <span>→</span>
                  <span className="bloomm-pill" style={{ padding: '4px 9px' }}>☀️ 3. Day Debate</span>
                  <span>→</span>
                  <span className="bloomm-pill" style={{ padding: '4px 9px' }}>⚖️ 4. Town Vote</span>
                </div>
              </div>
              <PlatformGuideTabs tab="MAFIA_FULL" />
            </>
          ) : game.id === 'undercover' ? (
            <div style={{ display: 'grid', gap: 8, fontSize: '0.8rem', lineHeight: 1.45 }}>
              <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
                <strong>🕵️ Secret Words:</strong> Civilians get the same secret word (e.g. <em>Biryani</em>), Undercover gets a closely related word (e.g. <em>Pulao</em>), and <strong>Mr. White</strong> gets a blank card!
              </div>
              <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
                <strong>🎙️ Clue Circle & Vote:</strong> Take turns giving a 1-sentence voice clue, debate who sounds off, and vote out suspects. If Mr. White is caught, they get 1 chance to guess the Civilians’ word to steal the win!
              </div>
            </div>
          ) : game.id === 'avalon' ? (
            <div style={{ display: 'grid', gap: 8, fontSize: '0.8rem', lineHeight: 1.45 }}>
              <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
                <strong>🔮 Oracle & Loyalists:</strong> Oracle sees who the Saboteurs are at the start—guide mission squads subtly without exposing yourself!
              </div>
              <div style={{ padding: '9px 12px', borderRadius: 12, background: 'rgba(225, 29, 72, 0.1)' }}>
                <strong>🗡️ Assassin & Saboteurs:</strong> Sneak onto squads to play Sabotage cards—or let the Assassin snipe the Oracle at 3–0 to steal the match!
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8, fontSize: '0.8rem', lineHeight: 1.45 }}>
              <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
                <strong>🔮 Psychic Clue & Spectrum Dial:</strong> One Psychic sees the hidden red bullseye on a spectrum (e.g., <em>Overrated ↔ Underrated</em>) and gives 1 clue. Teammates steer the needle while rivals bet Left or Right!
              </div>
              <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
                <strong>🎯 Scoring:</strong> Dead-center hits earn <strong>+4 pts</strong>, close hits <strong>+3</strong>, near hits <strong>+2</strong>. First team to <strong>10 points</strong> wins!
              </div>
            </div>
          )}
        </>
      )}

      <PillButton variant="primary" onClick={onClose} style={{ justifyContent: 'center', marginTop: 2 }}>
        <Sparkles size={15} /> Got It, Let’s Play!
      </PillButton>
    </ModalShell>
  );
}