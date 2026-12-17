import { ThemeId } from '@nightfall/shared';
import { BackdropPluginId } from '../../config/featureRegistry';
import { SafeBoundary } from '../primitives/SafeBoundary';
import { AmbientParallax } from './AmbientParallax';
import { NebulaMeshBackdrop } from './NebulaMeshBackdrop';

interface BackdropHostProps {
  plugin: BackdropPluginId;
  theme: ThemeId;
  phaseName?: string;
  inGame?: boolean;
}

// Zero-crash ultra-lite CSS gradient fallback
function PureGradientBackdrop({ theme }: { theme: ThemeId }) {
  const bg =
    theme === 'burgundy-noir'
      ? 'radial-gradient(circle at top, #3b1224 0%, #16090e 72%)'
      : theme === 'midnight-slate'
        ? 'radial-gradient(circle at top, #172554 0%, #070b14 74%)'
        : 'radial-gradient(circle at top, #fff1eb 0%, #fdf6f0 74%)';

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        background: bg,
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  );
}

export function BackdropHost({
  plugin,
  theme,
  phaseName = 'LOBBY',
  inGame = false,
}: BackdropHostProps) {
  const fallback = <PureGradientBackdrop theme={theme} />;

  if (plugin === 'pure-gradient') return fallback;

  return (
    <SafeBoundary name={`Backdrop:${plugin}`} fallback={fallback}>
      {plugin === 'living-scenery' ? (
        <AmbientParallax theme={theme} phaseName={phaseName} inGame={inGame} />
      ) : (
        <NebulaMeshBackdrop theme={theme} />
      )}
    </SafeBoundary>
  );
}