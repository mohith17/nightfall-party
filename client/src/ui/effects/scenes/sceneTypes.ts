export type TimeOfDay = 'morning' | 'evening' | 'night';

export interface SceneRenderContext {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  timeSec: number;
  pointer: { x: number; y: number };
}

export type SceneDrawFn = (rc: SceneRenderContext) => void;

export interface SceneDefinition {
  id: string;
  name: string;
  timeOfDay: TimeOfDay;
  dotStyle: 'mosaic' | 'led';
  draw: SceneDrawFn;
}