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

export function MafiaAtmosphereScene({ theme, phaseName, inGame }: MafiaAtmosphereSceneProps) {
  const activeTime: TimeOfDay = useMemo(() => {
    if (inGame) {
      if (phaseName.startsWith('NIGHT_') || phaseName === 'LAST_WILL') return 'night';
      if (phaseName === 'DAY_VOTING') return 'evening';
      return 'morning';
    }
    if (theme === 'midnight-slate') return 'night';
    if (theme === 'burgundy-noir') return 'evening';
    return 'morning';
  }, [theme, phaseName, inGame]);

  const [currentScene, setCurrentScene] = useState<SceneDefinition>(() =>
    pickRandomScene(activeTime)
  );
  const [fadingScene, setFadingScene] = useState<SceneDefinition | null>(null);

  const canvasMainRef = useRef<HTMLCanvasElement | null>(null);
  const canvasPrevRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0.5, y: 0.5 });

  useEffect(() => {
    if (activeTime === currentScene.timeOfDay) return;
    setFadingScene(currentScene);
    setCurrentScene(pickRandomScene(activeTime, currentScene.id));
    const timer = window.setTimeout(() => setFadingScene(null), 1850);
    return () => window.clearTimeout(timer);
  }, [activeTime, currentScene]);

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
    const enginePrev = new PixelMatrixEngine();

    let w = window.innerWidth;
    let h = window.innerHeight;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      mainCanvas.width = w;
      mainCanvas.height = h;
      if (canvasPrevRef.current) {
        canvasPrevRef.current.width = w;
        canvasPrevRef.current.height = h;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let lastFrame = 0;
    const start = performance.now();

    const loop = (now: number) => {
      if (now - lastFrame >= 32) {
        lastFrame = now;
        const elapsed = (now - start) / 1000;
        engineMain.renderFrame(
          mainCtx,
          w,
          h,
          elapsed,
          pointerRef.current,
          currentScene.dotStyle,
          currentScene.draw
        );

        if (fadingScene && canvasPrevRef.current) {
          const prevCtx = canvasPrevRef.current.getContext('2d');
          if (prevCtx) {
            enginePrev.renderFrame(
              prevCtx,
              w,
              h,
              elapsed,
              pointerRef.current,
              fadingScene.dotStyle,
              fadingScene.draw
            );
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [currentScene, fadingScene]);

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
        background: '#141826',
      }}
    >
      <canvas
        ref={canvasMainRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
        }}
      />

      {fadingScene && (
        <canvas
          key={fadingScene.id}
          ref={canvasPrevRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: 0,
            transition: 'opacity 1.8s ease-in-out',
          }}
        />
      )}

      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            activeTime === 'morning'
              ? 'rgba(12, 16, 28, 0.05)'
              : 'rgba(8, 11, 22, 0.12)',
          transition: 'background 1.8s ease',
        }}
      />
    </div>
  );
}