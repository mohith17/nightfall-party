import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChaosStateSnapshot,
  GhostOmenEvent,
  MatchRecapPayload,
  PartyStateSnapshot,
  Player,
  ReactionEvent,
  SoundCueId,
} from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { playPartySound } from '../../audio/soundEffects';
import { ChaosModsSection } from './ChaosModsModal';
import { SusMeterCard } from './SusMeterCard';
import { VibesDrawer } from './VibesDrawer';
import { MatchRecapModal } from './MatchRecapModal';

interface PartyOverlayProps {
  gameId: string;
  players: Player[];
  myId: string;
  isInGame: boolean;
  phaseName: string;
  myRole: string;
  isAlive: boolean;
  isGhost: boolean;
  party: PartyStateSnapshot;
  chaos: ChaosStateSnapshot;
  chaosModalOpen: boolean;
  onCloseChaosModal: () => void;
  vibeTrayOpen: boolean;
  onCloseVibeTray: () => void;
}

interface FloatingBubble extends ReactionEvent {
  leftPercent: number;
}

export function PartyOverlay({
  gameId,
  players,
  myId,
  isInGame,
  phaseName,
  myRole,
  isAlive,
  isGhost,
  party,
  chaos,
  chaosModalOpen,
  onCloseChaosModal,
  vibeTrayOpen,
  onCloseVibeTray,
}: PartyOverlayProps) {
  const [bubbles, setBubbles] = useState<FloatingBubble[]>([]);
  const [activeOmen, setActiveOmen] = useState<GhostOmenEvent | null>(null);
  const [recap, setRecap] = useState<MatchRecapPayload | null>(null);

  const isMafiaGame = gameId === 'mafia';
  const isDayDebate = isInGame && phaseName.startsWith('DAY');

  useEffect(() => {
    const onReaction = (ev: ReactionEvent) => {
      const bubble: FloatingBubble = {
        ...ev,
        leftPercent: 14 + Math.floor(Math.random() * 72),
      };
      setBubbles((prev) => [...prev.slice(-14), bubble]);
      window.setTimeout(() => {
        setBubbles((prev) => prev.filter((b) => b.id !== bubble.id));
      }, 2600);
    };

    const onSoundCue = ({ cue }: { senderName: string; cue: SoundCueId }) => playPartySound(cue);

    const onGhostOmen = (ev: GhostOmenEvent) => {
      setActiveOmen(ev);
      playPartySound('OMEN');
      window.setTimeout(() => setActiveOmen(null), 5500);
    };

    const onRecap = (payload: MatchRecapPayload) => {
      setRecap(payload);
      playPartySound('GAVEL');
    };

    socket.on('party:reaction', onReaction);
    socket.on('party:soundCue', onSoundCue);
    socket.on('party:ghostOmen', onGhostOmen);
    socket.on('party:recap', onRecap);
    return () => {
      socket.off('party:reaction', onReaction);
      socket.off('party:soundCue', onSoundCue);
      socket.off('party:ghostOmen', onGhostOmen);
      socket.off('party:recap', onRecap);
    };
  }, []);

  return (
    <>
      {isMafiaGame && (
        <ChaosModsSection
          players={players}
          myId={myId}
          isInGame={isInGame}
          isDayDebate={isDayDebate}
          myRole={myRole}
          isAlive={isAlive}
          chaos={chaos}
          modalOpen={chaosModalOpen}
          onCloseModal={onCloseChaosModal}
        />
      )}

      {isMafiaGame && isDayDebate && (
        <SusMeterCard players={players} myId={myId} isGhost={isGhost} party={party} />
      )}

      {/* Floating Live Reaction Emojis */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 65, overflow: 'hidden' }}>
        <AnimatePresence>
          {bubbles.map((b) => (
            <motion.div
              key={b.id}
              initial={{ y: '80vh', opacity: 0, scale: 0.7 }}
              animate={{ y: '18vh', opacity: 1, scale: 1.05 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.4, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                left: `${b.leftPercent}%`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: '2rem', lineHeight: 1 }}>{b.emoji}</span>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: 'rgba(15, 23, 42, 0.75)',
                  color: '#ffffff',
                  marginTop: 2,
                }}
              >
                {b.senderName}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Ghost Haunt Omen Banner */}
      <AnimatePresence>
        {activeOmen && (
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            style={{
              position: 'fixed',
              top: 64,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 68,
              padding: '12px 22px',
              borderRadius: 18,
              background: 'rgba(30, 27, 75, 0.94)',
              color: '#e0e7ff',
              border: '1px solid #818cf8',
              boxShadow: '0 10px 30px rgba(79, 70, 229, 0.4)',
              textAlign: 'center',
              pointerEvents: 'none',
            }}
          >
            <div style={{ fontSize: '0.68rem', fontWeight: 800, letterSpacing: 1.2, color: '#a5b4fc' }}>
              👻 WHISPER FROM BEYOND
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 900, letterSpacing: 2, marginTop: 2 }}>
              “{activeOmen.omen}”
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <VibesDrawer open={vibeTrayOpen} onClose={onCloseVibeTray} />

      <MatchRecapModal recap={recap} onClose={() => setRecap(null)} />
    </>
  );
}