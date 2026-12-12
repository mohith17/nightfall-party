import { useEffect, useState } from 'react';
import { EyeOff, Mic, Send, X, Zap } from 'lucide-react';
import { ChaosMutatorId, ChaosStateSnapshot, Player } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

const CHAOS_MODES: { id: ChaosMutatorId; badge: string; title: string; desc: string }[] = [
  {
    id: 'NONE',
    badge: '⚖️',
    title: 'Classic Mafia',
    desc: 'Standard Mafia, Doctor, Detective & Civilians with no extra twists.',
  },
  {
    id: 'JESTER',
    badge: '🃏',
    title: 'Secret Jester',
    desc: '1 Civilian becomes a solo Jester. If Town votes them out by day, Jester wins instantly!',
  },
  {
    id: 'PASS_THE_MIC',
    badge: '🎙️',
    title: 'Pass the Mic (15s)',
    desc: 'During Day Debate, each alive player gets a 15s solo mic spotlight while others are muted.',
  },
  {
    id: 'ANONYMOUS_WHISPER',
    badge: '🕵️',
    title: 'Anonymous Whisper',
    desc: 'Every alive player gets 1 anonymous 1-sentence chat message per match—truth or lie!',
  },
  {
    id: 'KARMA_TRAP',
    badge: '💣',
    title: 'Karma Trap',
    desc: 'If Town votes out an innocent Civilian, the first player who voted for them gets eliminated too!',
  },
];

interface ChaosModsSectionProps {
  players: Player[];
  myId: string;
  isInGame: boolean;
  isDayDebate: boolean;
  myRole: string;
  isAlive: boolean;
  chaos: ChaosStateSnapshot;
  modalOpen: boolean;
  onCloseModal: () => void;
}

export function ChaosModsSection({
  players,
  myId,
  isInGame,
  isDayDebate,
  myRole,
  isAlive,
  chaos,
  modalOpen,
  onCloseModal,
}: ChaosModsSectionProps) {
  const [whisperText, setWhisperText] = useState('');
  const [spotlightSecLeft, setSpotlightSecLeft] = useState(0);

  const amIHost = players.some((p) => p.id === myId && p.isHost);
  const spotlightPlayer = chaos.spotlightPlayerId
    ? players.find((p) => p.id === chaos.spotlightPlayerId)
    : null;
  const usedWhisper = chaos.anonWhisperUsedBy.includes(myId);

  useEffect(() => {
    if (!chaos.spotlightEndsAt) {
      setSpotlightSecLeft(0);
      return;
    }
    const tick = () => {
      setSpotlightSecLeft(Math.max(0, Math.ceil((chaos.spotlightEndsAt! - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [chaos.spotlightEndsAt]);

  const submitWhisper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whisperText.trim() || usedWhisper) return;
    socket.emit('party:anonWhisper', whisperText);
    setWhisperText('');
  };

  return (
    <>
      <ModalShell open={modalOpen} onClose={onCloseModal} maxWidth={460} zIndex={75}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Zap size={16} color="var(--accent)" /> Chaos & Side-Game Mods
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {isInGame
                ? 'Active mode locked during match — Host can switch in Lobby.'
                : amIHost
                  ? 'Pick 1 active twist for the next Mafia round:'
                  : 'Only the Host can switch the active Chaos Mod.'}
            </div>
          </div>
          <PillButton onClick={onCloseModal} style={{ padding: '4px 8px' }}>
            <X size={15} />
          </PillButton>
        </div>

        <div style={{ display: 'grid', gap: 8 }}>
          {CHAOS_MODES.map((m) => {
            const selected = chaos.activeMutator === m.id;
            const canChange = amIHost && !isInGame;
            return (
              <button
                key={m.id}
                type="button"
                disabled={!canChange}
                onClick={() => {
                  socket.emit('room:setChaosMutator', m.id);
                  onCloseModal();
                }}
                className="bloomm-card"
                style={{
                  padding: '11px 14px',
                  textAlign: 'left',
                  cursor: canChange ? 'pointer' : 'default',
                  borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                  background: selected ? 'var(--accent-soft)' : 'var(--bg-pill)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                    {m.badge} {m.title}
                  </span>
                  {selected && (
                    <span
                      style={{
                        fontSize: '0.66rem',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: 'var(--accent)',
                        color: '#fff',
                      }}
                    >
                      ACTIVE
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>
                  {m.desc}
                </div>
              </button>
            );
          })}
        </div>
      </ModalShell>

      {isInGame && myRole === 'JESTER' && (
        <div
          className="bloomm-card"
          style={{
            maxWidth: 640,
            margin: '10px auto 0',
            padding: '10px 14px',
            borderColor: '#f59e0b',
            background: 'rgba(245, 158, 11, 0.14)',
            fontSize: '0.8rem',
            fontWeight: 800,
          }}
        >
          🃏 SECRET CHAOS ROLE: YOU ARE THE JESTER! Act sus and trick the town into voting YOU out during Day Voting to win!
        </div>
      )}

      {isDayDebate && chaos.activeMutator === 'PASS_THE_MIC' && spotlightPlayer && (
        <div
          className="bloomm-card"
          style={{
            maxWidth: 640,
            margin: '10px auto 0',
            padding: '10px 14px',
            borderColor: '#16a34a',
            background: 'rgba(22, 163, 74, 0.12)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#16a34a', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Mic size={15} /> SPOTLIGHT MIC: {spotlightPlayer.id === myId ? 'YOUR TURN TO SPEAK!' : `${spotlightPlayer.name} is speaking`}
          </span>
          <span className="bloomm-pill" style={{ fontSize: '0.75rem', fontWeight: 800 }}>
            {spotlightSecLeft}s
          </span>
        </div>
      )}

      {isInGame && isAlive && chaos.activeMutator === 'ANONYMOUS_WHISPER' && (
        <div
          className="bloomm-card"
          style={{
            maxWidth: 640,
            margin: '10px auto 0',
            padding: '10px 14px',
          }}
        >
          <div style={{ fontSize: '0.73rem', fontWeight: 800, color: 'var(--accent)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
            <EyeOff size={13} />
            {usedWhisper
              ? 'ANONYMOUS WHISPER USED FOR THIS MATCH'
              : 'ANONYMOUS WHISPER (1 USE — POSTS SECRETLY TO PUBLIC CHAT)'}
          </div>
          {!usedWhisper && (
            <form onSubmit={submitWhisper} style={{ display: 'flex', gap: 6 }}>
              <input
                placeholder="Drop a secret tip or fake Mafia bluff..."
                value={whisperText}
                onChange={(e) => setWhisperText(e.target.value)}
                className="bloomm-pill"
                style={{ flex: 1, minWidth: 0, padding: '7px 12px', cursor: 'text' }}
              />
              <PillButton variant="primary" type="submit" style={{ padding: '7px 12px' }}>
                <Send size={13} /> Whisper
              </PillButton>
            </form>
          )}
        </div>
      )}
    </>
  );
}