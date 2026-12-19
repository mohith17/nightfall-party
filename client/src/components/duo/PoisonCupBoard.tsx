import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Flame, ShieldCheck, Skull, Sparkles } from 'lucide-react';
import { DuoMatchView, PoisonCupView } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { SPRING_TACTILE } from '../../ui/motion/presets';
import { PillButton } from '../../ui/primitives/PillButton';

interface PoisonCupBoardProps {
  match: DuoMatchView;
  myId: string;
}

const TAUNT_PRESETS = [
  'Left chalice is 100% clean, trust me.',
  'Middle one is a trap... or is it? 👀',
  'I didn’t even touch the right cup.',
  'Stare into my eyes and pick.',
];

const CUP_LABELS = ['Chalice I', 'Chalice II', 'Chalice III'];

export function PoisonCupBoard({ match, myId }: PoisonCupBoardProps) {
  const view = match.view as PoisonCupView;
  const [selectedPoison, setSelectedPoison] = useState<number>(1);
  const [tauntDraft, setTauntDraft] = useState('');

  const setter = match.players[view.setterIndex];
  const drinker = match.players[view.drinkerIndex];
  const amSetter = setter.id === myId;
  const amDrinker = drinker.id === myId;
  const amPlayer = amSetter || amDrinker;

  const lockPoison = () => {
    socket.emit('duo:action', {
      type: 'SET_POISON',
      cup: selectedPoison,
      taunt: tauntDraft.trim() || TAUNT_PRESETS[selectedPoison % TAUNT_PRESETS.length],
    });
    setTauntDraft('');
  };

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {/* Live Scoreboard */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 8 }}>
        {match.players.map((p, idx) => {
          const isSetterSeat = idx === view.setterIndex;
          return (
            <div
              key={p.id}
              style={{
                padding: '9px 12px',
                borderRadius: 14,
                background: 'var(--bg-pill)',
                border: `1.5px solid ${isSetterSeat ? '#a855f7' : 'var(--accent)'}`,
                textAlign: 'center',
                order: idx === 0 ? 0 : 2,
              }}
            >
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: isSetterSeat ? '#c084fc' : 'var(--accent)' }}>
                {isSetterSeat ? '🧪 ALCHEMIST' : '🍷 TASTER'}
              </div>
              <div style={{ fontWeight: 900, fontSize: '0.9rem', marginTop: 2 }}>{p.name}</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 900, marginTop: 2 }}>
                {p.score} <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>/ {view.winTarget}</span>
              </div>
            </div>
          );
        })}

        <div style={{ order: 1, fontWeight: 900, fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          R{view.round}
          <br />
          VS
        </div>
      </div>

      {/* Phase Status / Bluff Taunt Bubble */}
      <div
        style={{
          padding: '10px 14px',
          borderRadius: 14,
          background:
            view.phase === 'REVEAL'
              ? view.lastOutcome === 'POISONED'
                ? 'rgba(225, 29, 72, 0.18)'
                : 'rgba(34, 197, 94, 0.18)'
              : 'var(--accent-soft)',
          border: `1px solid ${
            view.phase === 'REVEAL'
              ? view.lastOutcome === 'POISONED'
                ? '#fb7185'
                : '#22c55e'
              : 'var(--accent)'
          }`,
          textAlign: 'center',
          fontSize: '0.82rem',
          fontWeight: 800,
        }}
      >
        {match.status === 'FINISHED' ? (
          <span>{match.headline}</span>
        ) : view.phase === 'SET_POISON' ? (
          amSetter ? (
            <span>🧪 Secretly poison 1 chalice below and drop a bluff for {drinker.name}!</span>
          ) : (
            <span>👀 {setter.name} is secretly poisoning one of the 3 chalices... (Spoiler-free!)</span>
          )
        ) : view.phase === 'CHOOSE_CUP' ? (
          <div style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--accent)' }}>
              {setter.name} says: “{view.taunt}”
            </span>
            <span>
              {amDrinker
                ? '🍷 Tap 1 chalice to drink — survive to score +1!'
                : `⏳ Waiting for ${drinker.name} to choose a chalice...`}
            </span>
          </div>
        ) : view.lastOutcome === 'POISONED' ? (
          <span style={{ color: '#fb7185' }}>
            ☠️ {drinker.name} drank the POISON! {setter.name} scores +1!
          </span>
        ) : (
          <span style={{ color: '#22c55e' }}>
            🥂 {drinker.name} dodged the venom! {drinker.name} scores +1!
          </span>
        )}
      </div>

      {/* 3 Ornate Interactive Chalices */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
        {[0, 1, 2].map((cupIdx) => {
          const isPoisonVisible = view.poisonedCup === cupIdx;
          const isPicked = view.pickedCup === cupIdx;
          const isSelectedDraft = view.phase === 'SET_POISON' && amSetter && selectedPoison === cupIdx;

          const canTapAsSetter = view.phase === 'SET_POISON' && amSetter;
          const canTapAsDrinker = view.phase === 'CHOOSE_CUP' && amDrinker;
          const clickable = canTapAsSetter || canTapAsDrinker;

          const borderColor =
            view.phase === 'REVEAL' && isPoisonVisible
              ? '#10b981'
              : isSelectedDraft
                ? '#10b981'
                : isPicked
                  ? 'var(--accent)'
                  : 'var(--border-subtle)';

          return (
            <motion.button
              key={cupIdx}
              type="button"
              whileHover={clickable ? { y: -4, scale: 1.03 } : undefined}
              whileTap={clickable ? { scale: 0.96 } : undefined}
              transition={SPRING_TACTILE}
              disabled={!clickable}
              onClick={() => {
                if (canTapAsSetter) setSelectedPoison(cupIdx);
                else if (canTapAsDrinker) socket.emit('duo:action', { type: 'CHOOSE_CUP', cup: cupIdx });
              }}
              className="bloomm-card"
              style={{
                padding: '18px 8px',
                cursor: clickable ? 'pointer' : 'default',
                display: 'grid',
                justifyItems: 'center',
                gap: 6,
                borderColor,
                background:
                  view.phase === 'REVEAL' && isPoisonVisible
                    ? 'rgba(16, 185, 129, 0.2)'
                    : isSelectedDraft
                      ? 'rgba(16, 185, 129, 0.16)'
                      : 'var(--bg-pill)',
                boxShadow:
                  (view.phase === 'REVEAL' && isPoisonVisible) || isSelectedDraft
                    ? '0 0 22px rgba(16, 185, 129, 0.45)'
                    : undefined,
              }}
            >
              <div style={{ fontSize: '2rem', lineHeight: 1 }}>
                {view.phase === 'REVEAL'
                  ? isPoisonVisible
                    ? '☠️'
                    : isPicked
                      ? '🥂'
                      : '🍷'
                  : isSelectedDraft || isPoisonVisible
                    ? '🧪'
                    : '🍷'}
              </div>
              <div style={{ fontWeight: 900, fontSize: '0.78rem' }}>{CUP_LABELS[cupIdx]}</div>

              {view.phase === 'REVEAL' && isPoisonVisible && (
                <span style={{ fontSize: '0.64rem', fontWeight: 900, color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <Skull size={11} /> VENOM
                </span>
              )}
              {view.phase === 'REVEAL' && isPicked && !isPoisonVisible && (
                <span style={{ fontSize: '0.64rem', fontWeight: 900, color: '#22c55e', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <ShieldCheck size={11} /> SAFE
                </span>
              )}
              {view.phase !== 'REVEAL' && isPoisonVisible && amSetter && (
                <span style={{ fontSize: '0.64rem', fontWeight: 900, color: '#10b981' }}>
                  <Flame size={10} style={{ display: 'inline' }} /> Secretly Poisoned
                </span>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Setter Bluff Input + Lock Poison CTA */}
      {view.phase === 'SET_POISON' && amSetter && (
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {TAUNT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTauntDraft(preset)}
                className="bloomm-pill"
                style={{ padding: '4px 9px', fontSize: '0.68rem' }}
              >
                {preset}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              placeholder="Optional mind-game bluff..."
              maxLength={70}
              value={tauntDraft}
              onChange={(e) => setTauntDraft(e.target.value)}
              className="bloomm-pill"
              style={{ flex: 1, minWidth: 0, padding: '8px 12px', fontSize: '0.78rem', cursor: 'text' }}
            />
            <PillButton variant="primary" onClick={lockPoison}>
              <Sparkles size={14} /> Lock Poison
            </PillButton>
          </div>
        </div>
      )}

      {/* Next Round Button after Reveal */}
      {view.phase === 'REVEAL' && match.status === 'PLAYING' && amPlayer && (
        <PillButton
          variant="primary"
          onClick={() => socket.emit('duo:action', { type: 'NEXT_ROUND' })}
          style={{ justifyContent: 'center' }}
        >
          Swap Roles & Next Round <ArrowRight size={15} />
        </PillButton>
      )}
    </div>
  );
}