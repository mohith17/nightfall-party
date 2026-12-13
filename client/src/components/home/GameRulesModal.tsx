import { BookOpen, X } from 'lucide-react';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';
import { GAME_MODES } from './GameModeSelector';

interface GameRulesModalProps {
  gameId: string | null;
  onClose: () => void;
}

export function GameRulesModal({ gameId, onClose }: GameRulesModalProps) {
  const game = GAME_MODES.find((g) => g.id === gameId) ?? GAME_MODES[0];

  return (
    <ModalShell open={Boolean(gameId)} onClose={onClose} maxWidth={540} zIndex={85}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: 'var(--accent)' }}>
          <BookOpen size={18} /> {game.title.toUpperCase()} — FIELD GUIDE
        </div>
        <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
          <X size={15} />
        </PillButton>
      </div>

      {game.id === 'mafia' ? (
        <>
          <div style={{ padding: 12, borderRadius: 16, background: 'var(--bg-pill)' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
              🔄 HOW EVERY ROUND FLOWS (4–15 PLAYERS)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: '0.76rem', fontWeight: 800 }}>
              <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🎭 1. Secret Roles</span>
              <span>→</span>
              <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🔪 2. Mafia Strikes</span>
              <span>→</span>
              <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🩺 3. Doctor Saves</span>
              <span>→</span>
              <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🔍 4. Detective Checks</span>
              <span>→</span>
              <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🗣️ 5. Day Debate & Vote</span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>
              🎙️ <strong>Auto-Voice Magic:</strong> Mics & Face-Off Cams lock automatically during Night—except 2+ Mafia or 2+ Detectives on their own turn!
            </div>
          </div>

          <div style={{ display: 'grid', gap: 7 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              🎭 SECRET ROLES & WIN GOALS
            </div>
            <div style={{ padding: '8px 12px', borderRadius: 12, background: 'rgba(225, 29, 72, 0.1)', fontSize: '0.78rem' }}>
              <strong>🔪 Mafia:</strong> Eliminate 1 player every night and blend in by day. <em>Wins when Mafia equals Town numbers.</em>
            </div>
            <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-pill)', fontSize: '0.78rem' }}>
              <strong>🩺 Doctor:</strong> Protect 1 player each night from Mafia attacks.
            </div>
            <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-pill)', fontSize: '0.78rem' }}>
              <strong>🔍 Detective:</strong> Inspect 1 suspect each night to reveal whether they are <strong>MAFIA</strong> or <strong>CLEAN</strong>.
            </div>
            <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-pill)', fontSize: '0.78rem' }}>
              <strong>🏘️ Civilian:</strong> Read voice cues, facial expressions, and Sus tags to vote out all Mafia.
            </div>
          </div>

          <div style={{ padding: 12, borderRadius: 16, background: 'var(--accent-soft)', fontSize: '0.76rem' }}>
            <div style={{ fontWeight: 800, color: 'var(--accent)', marginBottom: 4 }}>
              ⚡ OPTIONAL CHAOS MODS (IN LOBBY)
            </div>
            <div>
              • <strong>🃏 Secret Jester:</strong> Solo wild-card who wins instantly if Town votes them out!<br />
              • <strong>🎙️ Pass the Mic:</strong> 15s solo speaker turns during Day Debate.<br />
              • <strong>🕵️ Anonymous Whisper:</strong> 1 secret untraceable chat clue/bluff per player.<br />
              • <strong>💣 Karma Trap:</strong> Voting out an innocent Civilian eliminates their #1 accuser too!
            </div>
          </div>
        </>
      ) : game.id === 'undercover' ? (
        <>
          <div style={{ padding: 12, borderRadius: 16, background: 'var(--bg-pill)' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
              🔄 HOW EVERY ROUND FLOWS (4–15 PLAYERS)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: '0.76rem', fontWeight: 800 }}>
              <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🤫 1. Peek Secret Word</span>
              <span>→</span>
              <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🎙️ 2. Voice Circle Clues</span>
              <span>→</span>
              <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🗣️ 3. Open Debate</span>
              <span>→</span>
              <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🗳️ 4. Vote Out Sus</span>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 7 }}>
            <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-pill)', fontSize: '0.78rem' }}>
              <strong>🏘️ Civilians:</strong> Everyone gets the <strong>same secret word</strong> (e.g., <em>Biryani</em>).
            </div>
            <div style={{ padding: '8px 12px', borderRadius: 12, background: 'rgba(225, 29, 72, 0.1)', fontSize: '0.78rem' }}>
              <strong>🕵️ Undercover:</strong> Gets a <strong>closely related word</strong> (e.g., <em>Pulao</em>). Blend in without getting caught!
            </div>
            <div style={{ padding: '8px 12px', borderRadius: 12, background: 'rgba(245, 158, 11, 0.14)', fontSize: '0.78rem' }}>
              <strong>🤍 Mr. White (5+ Players):</strong> Gets <strong>NO word</strong>! Bluff through clues—and if voted out, guess the Civilians’ word to steal the win!
            </div>
          </div>
        </>
      ) : game.id === 'avalon' ? (
      <>
        <div style={{ padding: 12, borderRadius: 16, background: 'var(--bg-pill)' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
            🔄 HOW EVERY MISSION FLOWS (4–10 PLAYERS)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: '0.76rem', fontWeight: 800 }}>
            <span className="bloomm-pill" style={{ padding: '4px 9px' }}>👑 1. Nominate Squad</span>
            <span>→</span>
            <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🗳️ 2. Approve / Reject</span>
            <span>→</span>
            <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🃏 3. Success / Sabotage</span>
            <span>→</span>
            <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🗡️ 4. Assassin Shot</span>
          </div>
        </div>
        <div style={{ display: 'grid', gap: 7, fontSize: '0.78rem' }}>
          <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-pill)' }}>
            <strong>🔮 Oracle & Loyalists:</strong> Oracle sees who the Saboteurs are at the start—guide the team subtly without getting sniped!
          </div>
          <div style={{ padding: '8px 12px', borderRadius: 12, background: 'rgba(225, 29, 72, 0.1)' }}>
            <strong>🗡️ Assassin & Saboteurs:</strong> Sneak onto mission squads to play Sabotage cards—or let the Assassin snipe the Oracle at 3–0 to steal the win!
          </div>
        </div>
      </>
    ) : (
      <>
        <div style={{ padding: 12, borderRadius: 16, background: 'var(--bg-pill)' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
            🔄 HOW EVERY TURN FLOWS (4–15 PLAYERS)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: '0.76rem', fontWeight: 800 }}>
            <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🔮 1. Psychic Clue</span>
            <span>→</span>
            <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🎛️ 2. Squad Steers Dial</span>
            <span>→</span>
            <span className="bloomm-pill" style={{ padding: '4px 9px' }}>⚖️ 3. Rivals Bet Left/Right</span>
          </div>
        </div>
        <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-pill)', fontSize: '0.78rem' }}>
          <strong>🎯 Bullseye Scoring:</strong> Land right on the red center for <strong>+4 pts</strong>, close for <strong>+3</strong>, or near for <strong>+2</strong>. First squad to <strong>10 points</strong> wins!
        </div>
      </>
    )}
      {/* ) : (
        <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-pill)', fontSize: '0.82rem', lineHeight: 1.5 }}>
          <div style={{ fontWeight: 800, marginBottom: 6 }}>🚧 Coming Soon Preview</div>
          <p style={{ margin: 0 }}>{game.desc}</p>
        </div>
      )} */}

      <PillButton variant="primary" onClick={onClose} style={{ justifyContent: 'center' }}>
        Got It — Let’s Play!
      </PillButton>
    </ModalShell>
  );
}