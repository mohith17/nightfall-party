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

const PURE_GRADIENTS: Record<ThemeId, string> = {
  'pastel-cream': 'radial-gradient(circle at top, #fff1eb 0%, #fdf6f0 74%)',
  'burgundy-noir': 'radial-gradient(circle at top, #3b1224 0%, #16090e 72%)',
  'midnight-slate': 'radial-gradient(circle at top, #172554 0%, #070b14 74%)',
  'emerald-velvet': 'radial-gradient(circle at top, #0f3b2e 0%, #06130f 74%)',
  'cyber-dusk': 'radial-gradient(circle at top, #2e1065 0%, #0b0719 74%)',
  'obsidian-gold': 'radial-gradient(circle at top, #292010 0%, #08080a 74%)',
};

function PureGradientBackdrop({ theme }: { theme: ThemeId }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        background: PURE_GRADIENTS[theme] ?? PURE_GRADIENTS['midnight-slate'],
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