import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, EyeOff, Flame, Ghost, Mic, Send, Sparkles, Volume2, X, Zap } from 'lucide-react';
import {
  ChaosMutatorId,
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
}

interface FloatingBubble extends ReactionEvent {
  leftPercent: number;
}

const REACTIONS = ['🧢', '👀', '💀', '🚨', '👏', '🔥', '😂', '🤡'];
const SOUNDS: { id: SoundCueId; label: string }[] = [
  { id: 'GAVEL', label: '🔨 Gavel' },
  { id: 'DRUM_ROLL', label: '🥁 Drum Roll' },
  { id: 'BASS_DROP', label: '🎵 Drama' },
  { id: 'CRICKETS', label: '🦗 Crickets' },
  { id: 'SAD_TROMBONE', label: '🎺 Wah-Wah' },
  { id: 'AIRHORN', label: '📢 Airhorn' },
  { id: 'BOING', label: '🦘 Boing' },
  { id: 'VINE_BOOM', label: '💥 Boom' },
];
const GHOST_OMENS = ['BETRAYAL', 'LIAR', 'WATCH OUT', 'INNOCENT'];

const CHAOS_MODES: {
  id: ChaosMutatorId;
  badge: string;
  title: string;
  desc: string;
}[] = [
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
}: PartyOverlayProps) {
  const [bubbles, setBubbles] = useState<FloatingBubble[]>([]);
  const [activeOmen, setActiveOmen] = useState<GhostOmenEvent | null>(null);
  const [recap, setRecap] = useState<MatchRecapPayload | null>(null);
  const [vibeTrayOpen, setVibeTrayOpen] = useState(false);
  const [chaosModalOpen, setChaosModalOpen] = useState(false);
  const [whisperText, setWhisperText] = useState('');
  const [spotlightSecLeft, setSpotlightSecLeft] = useState(0);

  const amIHost = players.some((p) => p.id === myId && p.isHost);
  const isMafiaGame = gameId === 'mafia';
  const activeChaosMeta = CHAOS_MODES.find((m) => m.id === chaos.activeMutator) ?? CHAOS_MODES[0];

  useEffect(() => {
    if (!chaos.spotlightEndsAt) {
      setSpotlightSecLeft(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((chaos.spotlightEndsAt! - Date.now()) / 1000));
      setSpotlightSecLeft(rem);
    };
    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [chaos.spotlightEndsAt]);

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

    const onSoundCue = ({ cue }: { senderName: string; cue: SoundCueId }) => {
      playPartySound(cue);
    };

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

  const isDayDebate = isInGame && phaseName.startsWith('DAY');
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
  const spotlightPlayer = chaos.spotlightPlayerId
    ? players.find((p) => p.id === chaos.spotlightPlayerId)
    : null;
  const usedWhisper = chaos.anonWhisperUsedBy.includes(myId);

  const submitWhisper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whisperText.trim() || usedWhisper) return;
    socket.emit('party:anonWhisper', whisperText);
    setWhisperText('');
  };

  return (
    <>
      {/* 0. Chaos Mods Button & Modal (Shown ONLY in Nightfall: Mafia) */}
      {isMafiaGame && (
        <>
          <div
            style={{
              position: 'fixed',
              top: 12,
              right: 12,
              zIndex: 58,
              display: 'flex',
              gap: 6,
            }}
          >
            <button
              type="button"
              onClick={() => setChaosModalOpen(true)}
              className="bloomm-pill"
              style={{
                padding: '6px 12px',
                fontSize: '0.74rem',
                fontWeight: 800,
                background: chaos.activeMutator !== 'NONE' ? 'var(--accent)' : 'var(--bg-card)',
                color: chaos.activeMutator !== 'NONE' ? '#ffffff' : 'var(--text-primary)',
                boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
              }}
            >
              <Zap size={13} />
              {chaos.activeMutator === 'NONE'
                ? 'Chaos Mods'
                : `${activeChaosMeta.badge} ${activeChaosMeta.title}`}
            </button>
          </div>

          <AnimatePresence>
            {chaosModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setChaosModalOpen(false)}
                style={{
                  position: 'fixed',
                  inset: 0,
                  background: 'rgba(15, 23, 42, 0.6)',
                  backdropFilter: 'blur(4px)',
                  display: 'grid',
                  placeItems: 'center',
                  padding: 16,
                  zIndex: 75,
                }}
              >
                <motion.div
                  initial={{ y: 20, scale: 0.96 }}
                  animate={{ y: 0, scale: 1 }}
                  onClick={(e) => e.stopPropagation()}
                  className="bloomm-card"
                  style={{ width: '100%', maxWidth: 460, padding: 20, display: 'grid', gap: 12 }}
                >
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
                    <button
                      type="button"
                      onClick={() => setChaosModalOpen(false)}
                      className="bloomm-pill"
                      style={{ padding: '4px 8px' }}
                    >
                      <X size={15} />
                    </button>
                  </div>

                  <div style={{ display: 'grid', gap: 8, maxHeight: '58vh', overflowY: 'auto' }}>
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
                            setChaosModalOpen(false);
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
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {/* Secret Jester Personal Role Callout */}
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

      {/* Pass the Mic 15s Spotlight Banner */}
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

      {/* Anonymous Whisper Input (1 Per Match) */}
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
              <button type="submit" className="bloomm-btn-primary" style={{ padding: '7px 12px' }}>
                <Send size={13} /> Whisper
              </button>
            </form>
          )}
        </div>
      )}

      {/* 1. Floating Live Reaction Emojis */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 65,
          overflow: 'hidden',
        }}
      >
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

      {/* 2. Ghost Haunt Omen Banner */}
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

      {/* 3. Day Debate Live Sus Meter & Hot-Seat Spotlight */}
      {isDayDebate && (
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
                <button
                  key={p.id}
                  type="button"
                  disabled={p.id === myId}
                  onClick={() => socket.emit('party:toggleSus', p.id)}
                  className="bloomm-pill"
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
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Eliminated Player Poltergeist Haunt Panel */}
      {isDayDebate && isGhost && (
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
                  <button
                    key={omen}
                    type="button"
                    onClick={() => socket.emit('party:ghostVote', omen)}
                    className="bloomm-pill"
                    style={{
                      padding: '5px 11px',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      borderColor: picked ? '#6366f1' : 'var(--border-subtle)',
                      background: picked ? 'rgba(99, 102, 241, 0.16)' : 'var(--bg-pill)',
                    }}
                  >
                    {omen}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. Dynamic Vibe & Soundboard Strip */}
      <div
        style={{
          position: 'fixed',
          bottom: 'calc(var(--nightfall-dock-h, 134px) + 10px)',
          right: 12,
          left: 12,
          maxWidth: 680,
          margin: '0 auto',
          zIndex: 56,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 6,
          pointerEvents: 'none',
        }}
      >
        {vibeTrayOpen && (
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bloomm-card"
            style={{
              padding: '10px 12px',
              borderRadius: 18,
              display: 'grid',
              gap: 8,
              maxWidth: '100%',
              boxShadow: '0 10px 28px rgba(0,0,0,0.16)',
              pointerEvents: 'auto',
            }}
          >
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => socket.emit('party:react', emoji)}
                  className="bloomm-pill"
                  style={{ padding: '5px 8px', fontSize: '1rem' }}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {SOUNDS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => socket.emit('party:sound', s.id)}
                  className="bloomm-pill"
                  style={{ padding: '4px 9px', fontSize: '0.72rem', fontWeight: 700 }}
                >
                  <Volume2 size={12} /> {s.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        <button
          type="button"
          onClick={() => setVibeTrayOpen((v) => !v)}
          className="bloomm-pill"
          style={{
            padding: '7px 12px',
            fontSize: '0.75rem',
            fontWeight: 800,
            boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
            background: vibeTrayOpen ? 'var(--accent)' : 'var(--bg-card)',
            color: vibeTrayOpen ? '#ffffff' : 'var(--text-primary)',
            pointerEvents: 'auto',
          }}
        >
          <Sparkles size={14} /> {vibeTrayOpen ? 'Hide Vibes' : 'Vibes & SFX'}
        </button>
      </div>

      {/* 6. Post-Game Role Reveal & Squad Awards Modal */}
      <AnimatePresence>
        {recap && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(4px)',
              display: 'grid',
              placeItems: 'center',
              padding: 16,
              zIndex: 80,
            }}
          >
            <motion.div
              initial={{ y: 24, scale: 0.95 }}
              animate={{ y: 0, scale: 1 }}
              className="bloomm-card"
              style={{ width: '100%', maxWidth: 480, padding: 22, display: 'grid', gap: 14 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent)', fontWeight: 800 }}>
                  <Award size={18} /> MATCH RECAP & AWARDS
                </div>
                <button type="button" onClick={() => setRecap(null)} className="bloomm-pill" style={{ padding: '4px 8px' }}>
                  <X size={15} />
                </button>
              </div>

              <h2 style={{ fontSize: '1.3rem', margin: 0 }}>{recap.headline}</h2>

              <div style={{ display: 'grid', gap: 8, maxHeight: '50vh', overflowY: 'auto' }}>
                {recap.players.map((rp) => (
                  <div
                    key={rp.playerId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '9px 12px',
                      borderRadius: 14,
                      background: 'var(--bg-pill)',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                        {rp.playerName}{' '}
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: 999,
                            marginLeft: 4,
                            background: rp.role === 'MAFIA' ? 'rgba(225, 29, 72, 0.16)' : 'var(--accent-soft)',
                            color: rp.role === 'MAFIA' ? '#e11d48' : 'var(--accent)',
                          }}
                        >
                          {rp.role}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        {rp.speakingSeconds}s talked · {rp.susCount} sus tags
                      </div>
                    </div>

                    <span
                      className="bloomm-pill"
                      style={{ fontSize: '0.74rem', fontWeight: 800, whiteSpace: 'nowrap' }}
                    >
                      {rp.awardBadge} {rp.awardTitle}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setRecap(null)}
                className="bloomm-btn-primary"
                style={{ justifyContent: 'center' }}
              >
                Back to Lobby
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}