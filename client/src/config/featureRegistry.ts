// Central Plug-and-Play Feature & Combo Registry
// Flip any flag here to enable/disable modules cleanly without deleting code.

export type BackdropPluginId = 'nebula-mesh' | 'living-scenery' | 'pure-gradient';
export type LandingSkinId = 'afterhours-hero' | 'classic-hub';

export interface FeatureFlags {
  startingPage: boolean;    // Dedicated Starting Page on /
  viralShareCard: boolean;  // 1-tap 9:16 WhatsApp / IG Story recap PNG generator
  soloPage: boolean;        // Solo Hub + Focus Loft + Fakeout Reflex
  liveHub: boolean;         // /hub Public Lounges directory
  flexCloset: boolean;      // /profile Cosmetics & Auras
  talkToDev: boolean;       // Lonely Dev summon & Gmail feedback modal
  chillLounge: boolean;     // Synced YouTube Jukebox + Icebreaker Deck
  sideBooths: boolean;      // 0ms Room-under-Room voice booths
  cursorSpotlight: boolean; // Desktop radial cursor glow
  riftTransition: boolean;  // Matrix rain transition between screens
}

export function isSafeModeUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('safe') === '1';
}

export const FEATURES: FeatureFlags = {
  startingPage: true,
  viralShareCard: true,
  soloPage: true,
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
  landingSkin: 'afterhours-hero' as LandingSkinId,
};

export const BACKDROP_OPTIONS: { id: BackdropPluginId; label: string }[] = [
  { id: 'nebula-mesh', label: '✨ Interactive Mesh' },
  { id: 'living-scenery', label: '🎨 Living Scenes' },
  { id: 'pure-gradient', label: '⚡ Ultra-Lite' },
];