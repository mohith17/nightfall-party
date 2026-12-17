// Central Plug-and-Play Feature & Combo Registry
// Flip any flag here to enable/disable modules cleanly without deleting code.

export type BackdropPluginId = 'nebula-mesh' | 'living-scenery' | 'pure-gradient';
export type LandingSkinId = 'classic-hub' | 'custom-v2';

export interface FeatureFlags {
  soloPage: boolean;        // Off for initial main deploy; flip true when Solo games are ready
  liveHub: boolean;         // /hub Public Lounges directory
  flexCloset: boolean;      // /profile Cosmetics & Auras preview
  talkToDev: boolean;       // Lonely Dev WhatsApp summon & Gmail feedback modal
  cursorSpotlight: boolean; // Desktop radial cursor glow
  riftTransition: boolean;  // Matrix rain transition between screens
}

// Emergency Safe Mode: append ?safe=1 to the URL to disable heavy animations on low-end devices
export function isSafeModeUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('safe') === '1';
}

export const FEATURES: FeatureFlags = {
  soloPage: false, // Paused until main is deployed & core features are finished
  liveHub: true,
  flexCloset: true,
  talkToDev: true,
  cursorSpotlight: !isSafeModeUrl(),
  riftTransition: !isSafeModeUrl(),
};

// Default plug-and-play visual combo (can be swapped live or reverted automatically on error)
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