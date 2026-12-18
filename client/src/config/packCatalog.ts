import { SoundscapeId } from '../audio/soundscapeEngine';

export interface ScenePackItem {
  id: string;
  name: string;
  emoji: string;
  free: boolean;
  tagline: string;
  gradient: [string, string, string];
  accent: string;
  particleKind: 'stars' | 'rain' | 'embers' | 'lightning' | 'petals' | 'neon';
  defaultAudio: Record<SoundscapeId, number>;
}

export interface VoicePersonaItem {
  id: string;
  name: string;
  emoji: string;
  speakingBurst: string;   // Floating emoji pop-up when they talk
  free: boolean;
  tagColor: string;
  tagGlow: string;
  vibe: string;
  abilityName: string;
  abilityDesc: string;
  dspFilter: 'warm-dj' | 'radio' | 'doom-metal' | 'suit-ai' | 'vigilante' | 'phantom';
}

export const SCENE_PACKS: ScenePackItem[] = [
  {
    id: 'scene-starlit',
    name: 'Starlit Balcony',
    emoji: '🌙',
    free: true,
    tagline: 'Calm midnight sky with drifting stars and soft breeze.',
    gradient: ['#070b18', '#131d3b', '#1e1b4b'],
    accent: '#818cf8',
    particleKind: 'stars',
    defaultAudio: { rain: 0, brown: 15, fire: 0, wind: 25 },
  },
  {
    id: 'scene-pastel-study',
    name: 'Pastel Window',
    emoji: '🌸',
    free: true,
    tagline: 'Cozy floating petals and warm desk glow.',
    gradient: ['#2a1420', '#3d1c2e', '#1c0f17'],
    accent: '#fb7185',
    particleKind: 'petals',
    defaultAudio: { rain: 10, brown: 10, fire: 0, wind: 15 },
  },
  {
    id: 'scene-doomsday',
    name: 'Citadel Storm',
    emoji: '⚡',
    free: false,
    tagline: 'Emerald lightning over obsidian monoliths — pure Doomsday energy.',
    gradient: ['#020c08', '#06261b', '#0d3d2c'],
    accent: '#10b981',
    particleKind: 'lightning',
    defaultAudio: { rain: 40, brown: 45, fire: 0, wind: 50 },
  },
  {
    id: 'scene-monsoon',
    name: 'Mumbai Monsoon Balcony',
    emoji: '🌧️',
    free: false,
    tagline: 'Warm 2 AM skyline lights streaked with heavy monsoon rain.',
    gradient: ['#07131d', '#0f2537', '#1a2f42'],
    accent: '#38bdf8',
    particleKind: 'rain',
    defaultAudio: { rain: 65, brown: 25, fire: 0, wind: 30 },
  },
  {
    id: 'scene-neotokyo',
    name: 'Neo-Tokyo Rooftop',
    emoji: '🌃',
    free: false,
    tagline: 'Electric cyan & magenta skyline haze with floating cyber embers.',
    gradient: ['#0b061a', '#210b3b', '#0f1c3a'],
    accent: '#22d3ee',
    particleKind: 'neon',
    defaultAudio: { rain: 30, brown: 35, fire: 0, wind: 20 },
  },
  {
    id: 'scene-bonfire',
    name: 'Himalayan Bonfire Cabin',
    emoji: '🔥',
    free: false,
    tagline: 'Golden rising campfire sparks under a deep alpine winter sky.',
    gradient: ['#140905', '#2b1408', '#0e111d'],
    accent: '#f59e0b',
    particleKind: 'embers',
    defaultAudio: { rain: 0, brown: 15, fire: 70, wind: 35 },
  },
];

export const VOICE_PERSONAS: VoicePersonaItem[] = [
  {
    id: 'voice-dj',
    name: 'Late-Night DJ',
    emoji: '🎙️',
    speakingBurst: '🎙️✨',
    free: true,
    tagColor: '#f59e0b',
    tagGlow: '0 0 16px rgba(245, 158, 11, 0.55)',
    vibe: 'Warm studio radio bass boost.',
    abilityName: 'Studio Drop',
    abilityDesc: 'Subtle smooth broadcast EQ while you host the lobby.',
    dspFilter: 'warm-dj',
  },
  {
    id: 'voice-comms',
    name: 'Precinct Comms',
    emoji: '📻',
    speakingBurst: '📻⚡',
    free: true,
    tagColor: '#60a5fa',
    tagGlow: '0 0 16px rgba(96, 165, 250, 0.55)',
    vibe: 'Crisp detective walkie-talkie static.',
    abilityName: 'Over & Out',
    abilityDesc: 'Tactical radio bandpass ideal for Detective accusations.',
    dspFilter: 'radio',
  },
  {
    id: 'voice-dread',
    name: 'Doctor Dread',
    emoji: '🎭',
    speakingBurst: '🎭⚡',
    free: false,
    tagColor: '#10b981',
    tagGlow: '0 0 24px rgba(16, 185, 129, 0.85)',
    vibe: 'Doomsday metallic mask resonance + emerald glow.',
    abilityName: 'Doom Thunder Aura',
    abilityDesc: 'Pops a glowing 🎭⚡ mask & emerald shockwave tag whenever you speak.',
    dspFilter: 'doom-metal',
  },
  {
    id: 'voice-suit',
    name: 'Stark Suit AI',
    emoji: '🦾',
    speakingBurst: '🦾⚡',
    free: false,
    tagColor: '#fb7185',
    tagGlow: '0 0 24px rgba(251, 113, 133, 0.85)',
    vibe: 'Armored helmet HUD comms filter + crimson gold tag.',
    abilityName: 'HUD Lock-On',
    abilityDesc: 'Flashes a 🦾 helmet beacon with crisp futuristic voice telemetry.',
    dspFilter: 'suit-ai',
  },
  {
    id: 'voice-vigilante',
    name: 'Shadow Vigilante',
    emoji: '🦇',
    speakingBurst: '🦇🌑',
    free: false,
    tagColor: '#a855f7',
    tagGlow: '0 0 24px rgba(168, 85, 247, 0.85)',
    vibe: 'Deep nocturnal rooftop gravel + obsidian violet tag.',
    abilityName: 'Gotham Whisper',
    abilityDesc: 'Sends a dark 🦇 pulse ring across the Voice Dock as you interrogate.',
    dspFilter: 'vigilante',
  },
  {
    id: 'voice-phantom',
    name: 'Spectral Phantom',
    emoji: '👻',
    speakingBurst: '👻❄️',
    free: false,
    tagColor: '#22d3ee',
    tagGlow: '0 0 24px rgba(34, 211, 238, 0.85)',
    vibe: 'Cavernous ghost echo + frosty cyan tag.',
    abilityName: 'Haunt Echo',
    abilityDesc: 'Floats spectral 👻 trails whenever you speak from the living or dead.',
    dspFilter: 'phantom',
  },
];