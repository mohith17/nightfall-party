import { ThemeId } from '@nightfall/shared';

export interface ThemeDefinition {
  id: ThemeId;
  label: string;
  dot: string;
  vars: Record<string, string>;
  pageBackground: string;
}

export const THEME_REGISTRY: Record<string, ThemeDefinition> = {
  'pastel-cream': {
    id: 'pastel-cream' as ThemeId,
    label: 'Pastel',
    dot: '#f43f5e',
    vars: {},
    pageBackground: '',
  },
  'burgundy-noir': {
    id: 'burgundy-noir' as ThemeId,
    label: 'Burgundy',
    dot: '#fb7185',
    vars: {
      '--bg-page': '#1a0a10',
      '--bg-card': '#29111b',
      '--bg-pill': '#381725',
      '--text-primary': '#fdf2f8',
      '--text-muted': '#f9a8d4',
      '--border-subtle': 'rgba(244, 114, 182, 0.24)',
      '--accent': '#fb7185',
      '--accent-soft': 'rgba(251, 113, 133, 0.18)',
    },
    pageBackground: 'radial-gradient(circle at top, #31101e 0%, #1a0a10 70%)',
  },
  'midnight-slate': {
    id: 'midnight-slate' as ThemeId,
    label: 'Midnight',
    dot: '#818cf8',
    vars: {
      '--bg-page': '#0b1120',
      '--bg-card': '#151f32',
      '--bg-pill': '#1e293b',
      '--text-primary': '#f8fafc',
      '--text-muted': '#94a3b8',
      '--border-subtle': 'rgba(148, 163, 184, 0.22)',
      '--accent': '#818cf8',
      '--accent-soft': 'rgba(129, 140, 248, 0.18)',
    },
    pageBackground: 'radial-gradient(circle at top, #172554 0%, #0b1120 72%)',
  },
};

export const THEME_LIST: ThemeDefinition[] = Object.values(THEME_REGISTRY);

export function applyDocumentTheme(themeId: string): void {
  const root = document.documentElement;
  root.dataset.theme = themeId;

  const allKeys = [
    '--bg-page',
    '--bg-card',
    '--bg-pill',
    '--text-primary',
    '--text-muted',
    '--border-subtle',
    '--accent',
    '--accent-soft',
  ];

  const def = THEME_REGISTRY[themeId];
  if (def && Object.keys(def.vars).length > 0) {
    for (const [k, v] of Object.entries(def.vars)) {
      root.style.setProperty(k, v);
    }
    document.body.style.background = def.pageBackground || def.vars['--bg-page'];
    document.body.style.color = def.vars['--text-primary'];
  } else {
    for (const k of allKeys) root.style.removeProperty(k);
    document.body.style.background = '';
    document.body.style.color = '';
  }
}