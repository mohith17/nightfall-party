import { MafiaPhase, MafiaRole } from '@nightfall/shared';
import { Moon, Sparkles, Sun, Feather } from 'lucide-react';
import { GlassCard } from '../../../ui/primitives/GlassCard';

interface SkyArcBannerProps {
  phase: MafiaPhase;
  myRole: MafiaRole | 'CONDUCTOR';
}

export function SkyArcBanner({ phase, myRole }: SkyArcBannerProps) {
  const isNight =
    phase === 'NIGHT_MAFIA' || phase === 'NIGHT_DOCTOR' || phase === 'NIGHT_DETECTIVE';
  const isLastWill = phase === 'LAST_WILL';

  const chapterLabel = isLastWill
    ? 'FINAL WORDS'
    : isNight
      ? 'STARLIGHT CHAPTER'
      : 'SUNBEAM CHAPTER';

  const flavorText =
    phase === 'ROLE_REVEAL'
      ? 'Peek at your secret role card and get ready for nightfall~'
      : phase === 'NIGHT_MAFIA'
        ? myRole === 'MAFIA'
          ? 'Mafia is awake! Pick your target or skip tonight...'
          : 'Shhh... the Mafia is quietly choosing their target under the stars...'
        : phase === 'NIGHT_DOCTOR'
          ? myRole === 'DOCTOR'
            ? 'Doctor is awake! Choose one player (or yourself) to protect...'
            : 'Moonlight sparkles while the Doctor quietly guards a doorstep~'
          : phase === 'NIGHT_DETECTIVE'
            ? myRole === 'DETECTIVE'
              ? 'Detective is awake! Pick one suspect to uncover their secret...'
              : 'Footsteps echo in the dark... someone is gathering secret clues~'
            : phase === 'LAST_WILL'
              ? 'Silence falls as the eliminated soul pens their final words...'
              : phase === 'MORNING_REVEAL'
                ? 'Good morning! Check the Nightfall Chronicle for last night’s news~'
                : phase === 'DAY_DEBATE'
                  ? 'Spill the tea! Who’s acting sus? Debate before the sun sets~'
                  : phase === 'DAY_VOTING'
                    ? 'Time to decide! Cast your vote before dusk falls~'
                    : 'What a round! Ready for another cozy game?';

  return (
    <GlassCard
      style={{
        padding: '16px 20px',
        marginBottom: 16,
        background:
          isNight || isLastWill
            ? 'linear-gradient(135deg, rgba(99, 102, 241, 0.14), rgba(236, 72, 153, 0.12))'
            : 'linear-gradient(135deg, rgba(251, 191, 36, 0.16), rgba(244, 114, 182, 0.14))',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
        flexWrap: 'wrap',
      }}
    >
      <div style={{ position: 'relative', width: 210, height: 66, flexShrink: 0 }}>
        <svg viewBox="0 0 210 66" style={{ width: '100%', height: '100%' }}>
          <path
            d="M 15 62 A 90 54 0 0 1 195 62"
            fill="none"
            stroke="var(--accent)"
            strokeOpacity="0.3"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            top: 2,
            left: isNight || isLastWill ? 16 : 24,
            width: 24,
            height: 24,
            borderRadius: '50%',
            background: isNight || isLastWill ? 'rgba(129, 140, 248, 0.22)' : 'rgba(251, 191, 36, 0.25)',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {isLastWill ? (
            <Feather size={14} color="#fb7185" />
          ) : isNight ? (
            <Moon size={14} color="#818cf8" />
          ) : (
            <Sun size={15} color="#f59e0b" />
          )}
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 210, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 12,
            background: 'var(--bg-card)',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            color: 'var(--accent)',
          }}
        >
          <Sparkles size={16} />
        </div>
        <div>
          <div style={{ fontSize: '0.68rem', fontWeight: 900, letterSpacing: 0.7, color: 'var(--accent)' }}>
            {chapterLabel}
          </div>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, marginTop: 2 }}>{flavorText}</div>
        </div>
      </div>
    </GlassCard>
  );
}