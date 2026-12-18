// Central Plug-and-Play Feature & Combo Registry
// Flip any flag here to enable/disable modules cleanly without deleting code.

export type BackdropPluginId = 'nebula-mesh' | 'living-scenery' | 'pure-gradient';
export type LandingSkinId = 'classic-hub' | 'custom-v2';

export interface FeatureFlags {
  soloPage: boolean;        // Off until Solo games are ready
  liveHub: boolean;         // /hub Public Lounges directory
  flexCloset: boolean;      // /profile Cosmetics & Auras preview
  talkToDev: boolean;       // Lonely Dev summon & Gmail feedback modal
  chillLounge: boolean;     // Sprint 3B: Synced YouTube Jukebox + Icebreaker Deck
  sideBooths: boolean;      // Sprint 3B: 0ms Room-under-Room voice booths
  cursorSpotlight: boolean; // Desktop radial cursor glow
  riftTransition: boolean;  // Matrix rain transition between screens
}

export function isSafeModeUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('safe') === '1';
}

export const FEATURES: FeatureFlags = {
  soloPage: false,
  liveHub: true,
  flexCloset: true,
  talkToDev: true,
  chillLounge: true,
  sideBooths: true,
  cursorSpotlight: !isSafeModeUrl(),
  riftTransition: !isSafeModeUrl(),
};

export const ACTIVE_COMBO = {
  publicBackdrop: (isSafeModeUrl() ? 'pure-gradient' : 'nebula-mesh') as BackdropPluginId,
  roomBackdrop: (isSafeModeUrl() ? 'pure-gradient' : 'living-scenery') as BackdropPluginId,
  landingSkin: 'classic-hub' as LandingSkinId,
};

export const BACKDROP_OPTIONS: { id: BackdropPluginId; label: string }[] = [
  { id: 'nebula-mesh', label: '✨ Interactive Mesh' },
  { id: 'living-scenery', label: '🎨 Living Scenes' },
  { id: 'pure-gradient', label: '⚡ Ultra-Lite' },
];