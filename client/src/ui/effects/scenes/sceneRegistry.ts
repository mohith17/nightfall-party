import { SceneDefinition, TimeOfDay } from './sceneTypes';
import { drawMorningSeasideScene } from './pack1/morningSeasideScene';
import { drawEveningBridgeScene } from './pack1/eveningBridgeScene';
import { drawNightPierScene } from './pack1/nightPierScene';
import { drawLakesideSwingMorningScene } from './pack2/lakesideSwingMorningScene';
import { drawDaisyMeadowNightScene } from './pack2/daisyMeadowNightScene';
import { drawCatSnowNightScene } from './pack2/catSnowNightScene';
import { drawAuroraNightScene } from './pack2/auroraNightScene';

export const MORNING_SCENES: SceneDefinition[] = [
  {
    id: 'morning-seaside-balcony',
    name: 'Seaside Balcony & Ginger Cat',
    timeOfDay: 'morning',
    dotStyle: 'led',
    draw: drawMorningSeasideScene,
  },
  {
    id: 'morning-lakeside-swing',
    name: 'Sunlit Willow & Rope Swing',
    timeOfDay: 'morning',
    dotStyle: 'led',
    draw: drawLakesideSwingMorningScene,
  },
];

export const EVENING_SCENES: SceneDefinition[] = [
  {
    id: 'evening-golden-bridge',
    name: 'Golden-Hour Suspension Bridge',
    timeOfDay: 'evening',
    dotStyle: 'led',
    draw: drawEveningBridgeScene,
  },
];

export const NIGHT_SCENES: SceneDefinition[] = [
  {
    id: 'night-harbor-pier',
    name: 'Starry Harbor Pier & Fireflies',
    timeOfDay: 'night',
    dotStyle: 'led',
    draw: drawNightPierScene,
  },
  {
    id: 'night-daisy-meadow',
    name: 'Moonlit Daisy Meadow',
    timeOfDay: 'night',
    dotStyle: 'led',
    draw: drawDaisyMeadowNightScene,
  },
  {
    id: 'night-snowy-cat',
    name: 'Snowy Streetlamp & Black Cat',
    timeOfDay: 'night',
    dotStyle: 'led',
    draw: drawCatSnowNightScene,
  },
  {
    id: 'night-arctic-aurora',
    name: 'Northern Lights & Ice Lake',
    timeOfDay: 'night',
    dotStyle: 'led',
    draw: drawAuroraNightScene,
  },
];

const POOLS: Record<TimeOfDay, SceneDefinition[]> = {
  morning: MORNING_SCENES,
  evening: EVENING_SCENES,
  night: NIGHT_SCENES,
};

export function pickRandomScene(timeOfDay: TimeOfDay, excludeId?: string): SceneDefinition {
  const pool = POOLS[timeOfDay];
  if (pool.length === 1) return pool[0];
  const candidates = excludeId ? pool.filter((s) => s.id !== excludeId) : pool;
  const list = candidates.length > 0 ? candidates : pool;
  return list[Math.floor(Math.random() * list.length)];
}