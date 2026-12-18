import { useEffect, useMemo, useRef, useState } from 'react';
import { ThemeId } from '@nightfall/shared';
import { PixelMatrixEngine } from './scenes/pixelMatrixRenderer';
import { pickRandomScene } from './scenes/sceneRegistry';
import { SceneDefinition, TimeOfDay } from './scenes/sceneTypes';

interface MafiaAtmosphereSceneProps {
  theme: ThemeId;
  phaseName: string;
  inGame: boolean;
}

function mapThemeToTimeOfDay(theme: ThemeId): TimeOfDay {
  if (theme === 'pastel-cream') return 'morning';
  if (theme === 'burgundy-noir' || theme === 'cyber-dusk') return 'evening';
  return 'night';
}

const THEME_WASH: Record<ThemeId, string> = {
  'pastel-cream': 'rgba(12, 16, 28, 0.05)',
  'burgundy-noir': 'rgba(26, 6, 16, 0.14)',
  'midnight-slate': 'rgba(6, 10, 20, 0.1)',
  'emerald-velvet': 'rgba(4, 28, 20, 0.22)',
  'cyber-dusk': 'rgba(32, 10, 56, 0.26)',
  'obsidian-gold': 'rgba(14, 10, 4, 0.28)',
};

export function MafiaAtmosphereScene({ theme }: MafiaAtmosphereSceneProps) {
  const activeTime: TimeOfDay = useMemo(() => mapThemeToTimeOfDay(theme), [theme]);

  const [currentScene, setCurrentScene] = useState<SceneDefinition>(() =>
    pickRandomScene(activeTime)
  );

  const currentSceneRef = useRef<SceneDefinition>(currentScene);
  currentSceneRef.current = currentScene;

  const canvasMainRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const prev = currentSceneRef.current;
    if (prev.timeOfDay === activeTime) return;
    const next = pickRandomScene(activeTime, prev.id);
    currentSceneRef.current = next;
    setCurrentScene(next);
  }, [activeTime]);

  useEffect(() => {
    const updatePointer = (clientX: number, clientY: number) => {
      pointerRef.current = {
        x: clientX / Math.max(1, window.innerWidth),
        y: clientY / Math.max(1, window.innerHeight),
      };
    };
    const onMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);
    const onDown = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
    };
  }, []);

  useEffect(() => {
    const mainCanvas = canvasMainRef.current;
    if (!mainCanvas) return;
    const mainCtx = mainCanvas.getContext('2d');
    if (!mainCtx) return;

    const engineMain = new PixelMatrixEngine();
    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let resizeTimer = 0;

    const applySize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      mainCanvas.width = w;
      mainCanvas.height = h;
      engineMain.renderFrame(
        mainCtx,
        w,
        h,
        0,
        pointerRef.current,
        currentScene.renderStyle,
        currentScene.draw
      );
    };

    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(applySize, 150);
    };

    applySize();
    window.addEventListener('resize', onResize);

    if (prefersReducedMotion) {
      return () => {
        window.clearTimeout(resizeTimer);
        window.removeEventListener('resize', onResize);
      };
    }

    let raf = 0;
    let lastFrame = 0;
    const start = performance.now();
    const frameInterval = 33;

    const loop = (now: number) => {
      if (!document.hidden && now - lastFrame >= frameInterval) {
        lastFrame = now;
        const elapsed = (now - start) / 1000;
        engineMain.renderFrame(
          mainCtx,
          w,
          h,
          elapsed,
          pointerRef.current,
          currentScene.renderStyle,
          currentScene.draw
        );
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    };
  }, [currentScene]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 0,
        background: '#060913',
      }}
    >
      <canvas
        ref={canvasMainRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: THEME_WASH[theme] ?? THEME_WASH['midnight-slate'],
          transition: 'background 0.4s ease',
        }}
      />
    </div>
  );
}