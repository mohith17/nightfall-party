// Central catalog for AfterHours Speaking-Ring Auras & Flex Title badges

export interface AuraStyle {
  id: string;
  label: string;
  color: string;
  glow: string;
  free: boolean;
}

export interface FlexTitle {
  id: string;
  label: string;
  free: boolean;
}

export const AURA_STYLES: AuraStyle[] = [
  {
    id: 'emerald',
    label: 'Classic Mint',
    color: '#22c55e',
    glow: '0 0 18px rgba(34, 197, 94, 0.65)',
    free: true,
  },
  {
    id: 'rose',
    label: 'Velvet Rose',
    color: '#fb7185',
    glow: '0 0 18px rgba(251, 113, 133, 0.68)',
    free: true,
  },
  {
    id: 'violet',
    label: 'Midnight Pulse',
    color: '#a78bfa',
    glow: '0 0 18px rgba(167, 139, 250, 0.7)',
    free: true,
  },
  {
    id: 'gold',
    label: 'VIP Sovereign Gold',
    color: '#f59e0b',
    glow: '0 0 22px rgba(245, 158, 11, 0.8)',
    free: false,
  },
  {
    id: 'cyber',
    label: 'Neon Prism Cyan',
    color: '#38bdf8',
    glow: '0 0 22px rgba(56, 189, 248, 0.8)',
    free: false,
  },
];

export const FLEX_TITLES: FlexTitle[] = [
  { id: 'night-owl', label: '🦉 Night Owl', free: true },
  { id: 'gaslighter', label: '🎭 Master Gaslighter', free: true },
  { id: 'vibe-curator', label: '🎧 Vibe Curator', free: true },
  { id: 'founder', label: '👑 Founding Club', free: false },
  { id: 'architect', label: '⚡ House Architect', free: false },
];

export function isAdminVerifiedSession(): boolean {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem('afterhours_admin_verified') === '1';
}

export function getStoredFlex(): { flexAura: string; flexTitle: string } {
  if (typeof window === 'undefined') {
    return { flexAura: 'emerald', flexTitle: 'night-owl' };
  }
  return {
    flexAura: localStorage.getItem('afterhours_aura') || 'emerald',
    flexTitle: localStorage.getItem('afterhours_title') || 'night-owl',
  };
}

export function saveStoredFlex(flexAura: string, flexTitle: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('afterhours_aura', flexAura);
  localStorage.setItem('afterhours_title', flexTitle);
}

export function getAuraMeta(auraId?: string): AuraStyle {
  return AURA_STYLES.find((a) => a.id === auraId) ?? AURA_STYLES[0];
}

export function getTitleMeta(titleId?: string): FlexTitle {
  return FLEX_TITLES.find((t) => t.id === titleId) ?? FLEX_TITLES[0];
}