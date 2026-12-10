import { motion } from 'framer-motion';
import { MafiaPhase, MafiaRole } from '@nightfall/shared';

interface SkyArcBannerProps {
  phase: MafiaPhase;
  myRole: MafiaRole | 'CONDUCTOR';
}

const ARC_PROGRESS: Record<MafiaPhase, number> = {
  ROLE_REVEAL: 0.14,
  NIGHT_MAFIA: 0.25,
  NIGHT_DOCTOR: 0.52,
  NIGHT_DETECTIVE: 0.8,
  MORNING_REVEAL: 0.22,
  DAY_DEBATE: 0.55,
  DAY_VOTING: 0.86,
  GAME_OVER: 0.5,
};

const STARS = [
  { x: 48, y: 34, size: 11, delay: 0 },
  { x: 105, y: 20, size: 8, delay: 0.4 },
  { x: 175, y: 16, size: 12, delay: 0.8 },
  { x: 248, y: 24, size: 9, delay: 0.2 },
  { x: 305, y: 42, size: 11, delay: 0.6 },
  { x: 132, y: 52, size: 7, delay: 1.0 },
  { x: 222, y: 48, size: 8, delay: 0.5 },
];

function getPookieStory(phase: MafiaPhase, myRole: MafiaRole | 'CONDUCTOR'): string {
  if (phase === 'ROLE_REVEAL') return 'Peek at your secret card, bestie! Keep a poker face~ ✨🎴';
  if (phase === 'NIGHT_MAFIA') {
    return myRole === 'MAFIA'
      ? 'Psst! Your mic is secret now—pick a target with your squad~ 🦊🌙'
      : 'Shhh... the town is cozy asleep while sneaky shadows tiptoe around~ 💤🌙';
  }
  if (phase === 'NIGHT_DOCTOR') {
    return myRole === 'DOCTOR'
      ? 'Quick! Mix your sparkly healing potion and save someone tonight~ 💚🧪'
      : 'Moonlight sparkles while the Doctor quietly guards a doorstep~ ✨🩺';
  }
  if (phase === 'NIGHT_DETECTIVE') {
    return myRole === 'DETECTIVE'
      ? 'Put on your detective hat and inspect a suspect closely~ 🔍🐾'
      : 'Footsteps echo in the dark... someone is gathering secret clues~ 🕵️‍♀️🌟';
  }
  if (phase === 'MORNING_REVEAL') return 'Rise & shine sleepyheads! Let’s see who survived the night~ ☀️🥐';
  if (phase === 'DAY_DEBATE') return 'Spill the tea! Who’s acting sus? Debate before the sun sets~ ☕💬';
  if (phase === 'DAY_VOTING') return 'Gavel time! Cast your vote carefully—every voice counts~ ⚖️🌸';
  return 'What a legendary round! Group hug under the confetti~ 🎉💖';
}

export function SkyArcBanner({ phase, myRole }: SkyArcBannerProps) {
  const isNight = phase.startsWith('NIGHT_');
  const t = ARC_PROGRESS[phase];
  const angle = Math.PI * (1 - t); // Semicircle from left (PI) to right (0)
  const cx = 180 + 140 * Math.cos(angle);
  const cy = 112 - 84 * Math.sin(angle);

  return (
    <motion.div
      layout
      className="bloomm-card"
      style={{
        padding: '16px 22px',
        marginBottom: 18,
        overflow: 'hidden',
        background: isNight
          ? 'linear-gradient(135deg, #131829 0%, #241734 100%)'
          : 'linear-gradient(135deg, #fff5eb 0%, #ffe6ee 100%)',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        alignItems: 'center',
        gap: 16,
      }}
    >
      {/* Semicircle Sky Dome with Animated Moon / Sun & Stars */}
      <div style={{ width: '100%', maxWidth: 360, margin: '0 auto' }}>
        <svg viewBox="0 0 360 124" style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
          {/* Semicircle Orbital Arc */}
          <path
            d="M 40 112 A 140 84 0 0 1 320 112"
            fill="none"
            stroke={isNight ? 'rgba(165, 180, 252, 0.25)' : 'rgba(224, 122, 143, 0.28)'}
            strokeWidth="2"
            strokeDasharray="5 6"
          />

          {/* Twinkling Night Stars */}
          {isNight &&
            STARS.map((s, idx) => (
              <motion.text
                key={idx}
                x={s.x}
                y={s.y}
                fill="#fde68a"
                fontSize={s.size}
                animate={{ opacity: [0.25, 1, 0.25], scale: [0.85, 1.15, 0.85] }}
                transition={{ duration: 2.2, repeat: Infinity, delay: s.delay }}
              >
                ✦
              </motion.text>
            ))}

          {/* Fluffy Day Clouds */}
          {!isNight && (
            <>
              <motion.ellipse
                cx="95"
                cy="38"
                rx="24"
                ry="10"
                fill="rgba(255,255,255,0.85)"
                animate={{ x: [0, 8, 0] }}
                transition={{ duration: 5, repeat: Infinity }}
              />
              <motion.ellipse
                cx="265"
                cy="32"
                rx="28"
                ry="11"
                fill="rgba(255,255,255,0.85)"
                animate={{ x: [0, -8, 0] }}
                transition={{ duration: 6, repeat: Infinity }}
              />
            </>
          )}

          {/* Orbiting Moon or Sun */}
          <motion.g
            animate={{ x: cx, y: cy }}
            transition={{ type: 'spring', stiffness: 70, damping: 16 }}
          >
            <circle
              r={isNight ? 18 : 20}
              fill={isNight ? 'rgba(253, 230, 138, 0.18)' : 'rgba(251, 191, 36, 0.25)'}
            />
            {isNight ? (
              <path
                d="M -4 -10 A 11 11 0 1 0 10 6 A 9 9 0 1 1 -4 -10 Z"
                fill="#fde68a"
              />
            ) : (
              <circle r="12" fill="#fbbf24" />
            )}
          </motion.g>
        </svg>
      </div>

      {/* Cute Pookie Mascot & Live Story Caption */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <motion.div
          animate={{ y: [0, -6, 0], rotate: [-2, 2, -2] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            width: 54,
            height: 54,
            borderRadius: 20,
            flexShrink: 0,
            background: isNight ? 'rgba(129, 140, 248, 0.2)' : '#ffffff',
            border: '1px solid var(--border-subtle)',
            display: 'grid',
            placeItems: 'center',
            fontSize: '1.65rem',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {isNight ? '🦉' : '🐰'}
        </motion.div>

        <div>
          <div
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              letterSpacing: 0.8,
              color: 'var(--accent)',
              textTransform: 'uppercase',
            }}
          >
            {isNight ? 'Starlight Chapter' : 'Sunbeam Chapter'}
          </div>
          <motion.p
            key={phase}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ fontSize: '0.96rem', fontWeight: 700, marginTop: 3, lineHeight: 1.4 }}
          >
            {getPookieStory(phase, myRole)}
          </motion.p>
        </div>
      </div>
    </motion.div>
  );
}