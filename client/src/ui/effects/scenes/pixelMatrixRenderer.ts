import { SceneDrawFn, SceneRenderStyle } from './sceneTypes';

export class PixelMatrixEngine {
  private bufferCanvas: HTMLCanvasElement;
  private bufferCtx: CanvasRenderingContext2D;
  // Cache the tiny repeating LED grid tile so we never rebuild it per frame
  private gridPatternCache: { key: string; pattern: CanvasPattern | null } = {
    key: '',
    pattern: null,
  };

  constructor() {
    this.bufferCanvas = document.createElement('canvas');
    const ctx = this.bufferCanvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.bufferCtx = ctx;
  }

  private getGridPattern(
    targetCtx: CanvasRenderingContext2D,
    cellPx: number,
    style: 'led' | 'mosaic'
  ): CanvasPattern | null {
    const step = Math.max(3, Math.round(cellPx));
    const key = `${step}:${style}`;
    if (this.gridPatternCache.key === key) return this.gridPatternCache.pattern;

    // Paint a single LED cell border once, then tile it across the canvas on GPU
    const tile = document.createElement('canvas');
    tile.width = step;
    tile.height = step;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    tctx.fillStyle = style === 'led' ? 'rgba(14, 18, 32, 0.36)' : 'rgba(14, 18, 32, 0.18)';
    tctx.fillRect(0, 0, step, 1);
    tctx.fillRect(0, 0, 1, step);

    const pattern = targetCtx.createPattern(tile, 'repeat');
    this.gridPatternCache = { key, pattern };
    return pattern;
  }

  renderFrame(
    targetCtx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    timeSec: number,
    pointer: { x: number; y: number },
    renderStyle: SceneRenderStyle,
    drawScene: SceneDrawFn
  ): void {
    const isMobile = viewW < 640;

    // 1. High-Density Scenic Painterly Mode (760px desktop / 400px mobile for fast 30fps)
    if (renderStyle === 'scenic') {
      const cols = isMobile ? 400 : 760;
      const rows = Math.max(220, Math.round((cols * viewH) / Math.max(1, viewW)));

      if (this.bufferCanvas.width !== cols || this.bufferCanvas.height !== rows) {
        this.bufferCanvas.width = cols;
        this.bufferCanvas.height = rows;
      }

      this.bufferCtx.save();
      this.bufferCtx.imageSmoothingEnabled = true;
      this.bufferCtx.clearRect(0, 0, cols, rows);
      drawScene({ ctx: this.bufferCtx, w: cols, h: rows, timeSec, pointer });
      this.bufferCtx.restore();

      targetCtx.save();
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'medium';
      targetCtx.clearRect(0, 0, viewW, viewH);
      targetCtx.drawImage(this.bufferCanvas, 0, 0, cols, rows, 0, 0, viewW, viewH);
      targetCtx.restore();
      return;
    }

    // 2. Smooth Anti-Aliased Mode
    if (renderStyle === 'smooth') {
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      const bufW = Math.max(320, Math.round(viewW * dpr));
      const bufH = Math.max(240, Math.round(viewH * dpr));

      if (this.bufferCanvas.width !== bufW || this.bufferCanvas.height !== bufH) {
        this.bufferCanvas.width = bufW;
        this.bufferCanvas.height = bufH;
      }

      this.bufferCtx.save();
      this.bufferCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.bufferCtx.imageSmoothingEnabled = true;
      this.bufferCtx.clearRect(0, 0, viewW, viewH);
      drawScene({ ctx: this.bufferCtx, w: viewW, h: viewH, timeSec, pointer });
      this.bufferCtx.restore();

      targetCtx.save();
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.clearRect(0, 0, viewW, viewH);
      targetCtx.drawImage(this.bufferCanvas, 0, 0, bufW, bufH, 0, 0, viewW, viewH);
      targetCtx.restore();
      return;
    }

    // 3. GPU-Accelerated LED / Mosaic Dot-Matrix Mode (zero getImageData CPU stalls!)
    const cols = isMobile ? 156 : 310;
    const cellSize = viewW / cols;
    const rows = Math.max(84, Math.ceil(viewH / cellSize));

    if (this.bufferCanvas.width !== cols || this.bufferCanvas.height !== rows) {
      this.bufferCanvas.width = cols;
      this.bufferCanvas.height = rows;
    }

    this.bufferCtx.save();
    this.bufferCtx.clearRect(0, 0, cols, rows);
    drawScene({ ctx: this.bufferCtx, w: cols, h: rows, timeSec, pointer });
    this.bufferCtx.restore();

    // Upscale pixel blocks crisply on GPU with nearest-neighbor sampling
    targetCtx.save();
    targetCtx.imageSmoothingEnabled = false;
    targetCtx.fillStyle = '#141826';
    targetCtx.fillRect(0, 0, viewW, viewH);
    targetCtx.drawImage(this.bufferCanvas, 0, 0, cols, rows, 0, 0, viewW, viewH);

    // Stamp the cached LED dot-matrix grid overlay in 1 single draw call
    const pattern = this.getGridPattern(targetCtx, cellSize, renderStyle);
    if (pattern) {
      targetCtx.fillStyle = pattern;
      targetCtx.fillRect(0, 0, viewW, viewH);
    }
    targetCtx.restore();
  }
}