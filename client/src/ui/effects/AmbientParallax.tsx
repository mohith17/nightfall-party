import { ThemeId } from '@nightfall/shared';
import { MafiaAtmosphereScene } from './MafiaAtmosphereScene';

interface AmbientParallaxProps {
  theme: ThemeId;
  phaseName?: string;
  inGame?: boolean;
}

export function AmbientParallax({
  theme,
  phaseName = 'LOBBY',
  inGame = false,
}: AmbientParallaxProps) {
  return (
    <MafiaAtmosphereScene
      theme={theme}
      phaseName={phaseName}
      inGame={inGame}
    />
  );
}