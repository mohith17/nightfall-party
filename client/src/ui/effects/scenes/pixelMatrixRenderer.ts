import { SceneDrawFn, SceneRenderStyle } from './sceneTypes';

export class PixelMatrixEngine {
  private bufferCanvas: HTMLCanvasElement;
  private bufferCtx: CanvasRenderingContext2D;

  constructor() {
    this.bufferCanvas = document.createElement('canvas');
    const ctx = this.bufferCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.bufferCtx = ctx;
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

    // High-Density Scenic Painterly Mode (840px desktop / 420px mobile)
    if (renderStyle === 'scenic') {
      const cols = isMobile ? 420 : 840;
      const rows = Math.max(230, Math.round((cols * viewH) / Math.max(1, viewW)));

      if (this.bufferCanvas.width !== cols || this.bufferCanvas.height !== rows) {
        this.bufferCanvas.width = cols;
        this.bufferCanvas.height = rows;
      }

      this.bufferCtx.save();
      this.bufferCtx.imageSmoothingEnabled = true;
      this.bufferCtx.clearRect(0, 0, cols, rows);
      drawScene({
        ctx: this.bufferCtx,
        w: cols,
        h: rows,
        timeSec,
        pointer,
      });
      this.bufferCtx.restore();

      targetCtx.save();
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.clearRect(0, 0, viewW, viewH);
      targetCtx.drawImage(this.bufferCanvas, 0, 0, cols, rows, 0, 0, viewW, viewH);
      targetCtx.restore();
      return;
    }

    // Smooth Anti-Aliased Mode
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
      drawScene({
        ctx: this.bufferCtx,
        w: viewW,
        h: viewH,
        timeSec,
        pointer,
      });
      this.bufferCtx.restore();

      targetCtx.save();
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.clearRect(0, 0, viewW, viewH);
      targetCtx.drawImage(this.bufferCanvas, 0, 0, bufW, bufH, 0, 0, viewW, viewH);
      targetCtx.restore();
      return;
    }

    // LED / Mosaic Dot-Matrix Mode
    const cols = isMobile ? 156 : 310;
    const cellSize = viewW / cols;
    const rows = Math.max(84, Math.ceil(viewH / cellSize));

    if (this.bufferCanvas.width !== cols || this.bufferCanvas.height !== rows) {
      this.bufferCanvas.width = cols;
      this.bufferCanvas.height = rows;
    }

    this.bufferCtx.save();
    this.bufferCtx.clearRect(0, 0, cols, rows);
    drawScene({
      ctx: this.bufferCtx,
      w: cols,
      h: rows,
      timeSec,
      pointer,
    });
    this.bufferCtx.restore();

    const imgData = this.bufferCtx.getImageData(0, 0, cols, rows).data;

    targetCtx.fillStyle = '#141826';
    targetCtx.fillRect(0, 0, viewW, viewH);

    const gap =
      renderStyle === 'led'
        ? Math.min(0.72, Math.max(0.4, cellSize * 0.11))
        : Math.min(0.42, Math.max(0.25, cellSize * 0.06));
    const drawSize = Math.max(1.2, cellSize - gap);
    const halfGap = (cellSize - drawSize) * 0.5;

    for (let r = 0; r < rows; r++) {
      const py = r * cellSize + halfGap;
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 4;
        const red = imgData[idx];
        const green = imgData[idx + 1];
        const blue = imgData[idx + 2];

        const luma = (red * 0.299 + green * 0.587 + blue * 0.114) / 255;
        const boost = luma > 0.72 ? 1.12 : 1.03;
        const rr = Math.min(255, Math.round(red * boost));
        const gg = Math.min(255, Math.round(green * boost));
        const bb = Math.min(255, Math.round(blue * boost));

        targetCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
        targetCtx.fillRect(c * cellSize + halfGap, py, drawSize, drawSize);
      }
    }
  }
}