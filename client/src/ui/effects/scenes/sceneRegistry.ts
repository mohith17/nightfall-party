import { SceneDefinition, TimeOfDay } from './sceneTypes';
import { drawMorningSeasideScene } from './morning/morningSeasideScene';
import { drawEveningBridgeScene } from './evening/eveningBridgeScene';
import { drawDaisyMeadowNightScene } from './night/daisyMeadowNightScene';
import { drawNightPierScene } from './night/nightPierScene';
import { drawCatSnowNightScene } from './night/catSnowNightScene';
import { drawAuroraNightScene } from './night/auroraNightScene';

export const MORNING_SCENES: SceneDefinition[] = [
  {
    id: 'morning-seaside-balcony',
    name: 'Seaside Balcony & Ginger Cat',
    timeOfDay: 'morning',
    renderStyle: 'scenic',
    draw: drawMorningSeasideScene,
  },
];

export const EVENING_SCENES: SceneDefinition[] = [
  {
    id: 'evening-golden-bridge',
    name: 'Golden-Hour Suspension Bridge',
    timeOfDay: 'evening',
    renderStyle: 'led',
    draw: drawEveningBridgeScene,
  },
];

export const NIGHT_SCENES: SceneDefinition[] = [
  {
    id: 'night-daisy-meadow',
    name: 'Moonlit Daisy Meadow',
    timeOfDay: 'night',
    renderStyle: 'scenic',
    draw: drawDaisyMeadowNightScene,
  },
  {
    id: 'night-harbor-pier',
    name: 'Starry Harbor Pier & Fireflies',
    timeOfDay: 'night',
    renderStyle: 'scenic',
    draw: drawNightPierScene,
  },
  {
    id: 'night-snowy-cat',
    name: 'Snowy Streetlamp & Black Cat',
    timeOfDay: 'night',
    renderStyle: 'scenic',
    draw: drawCatSnowNightScene,
  },
  {
    id: 'night-arctic-aurora',
    name: 'Northern Lights & Ice Lake',
    timeOfDay: 'night',
    renderStyle: 'scenic',
    draw: drawAuroraNightScene,
  },
];

const POOLS: Record<TimeOfDay, SceneDefinition[]> = {
  morning: MORNING_SCENES,
  evening: EVENING_SCENES,
  night: NIGHT_SCENES,
};

const decks: Record<TimeOfDay, string[]> = {
  morning: [],
  evening: [],
  night: [],
};

let initialNightServed = false;

function refillDeck(timeOfDay: TimeOfDay, excludeId?: string): string[] {
  const ids = POOLS[timeOfDay].map((s) => s.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  if (excludeId && ids.length > 1 && ids[0] === excludeId) {
    [ids[0], ids[1]] = [ids[1], ids[0]];
  }
  return ids;
}

export function pickRandomScene(timeOfDay: TimeOfDay, excludeId?: string): SceneDefinition {
  const pool = POOLS[timeOfDay];
  if (pool.length === 1) return pool[0];

  if (timeOfDay === 'night' && !initialNightServed) {
    initialNightServed = true;
    const daisy = pool.find((s) => s.id === 'night-daisy-meadow');
    if (daisy) {
      decks.night = refillDeck('night', daisy.id);
      return daisy;
    }
  }

  if (decks[timeOfDay].length === 0) {
    decks[timeOfDay] = refillDeck(timeOfDay, excludeId);
  }
  const nextId = decks[timeOfDay].shift();
  return pool.find((s) => s.id === nextId) ?? pool[0];
}