import { ThemeId } from '@nightfall/shared';

export interface ThemeDefinition {
  id: ThemeId;
  label: string;
  dot: string;
  vars: Record<string, string>;
}

export const THEME_REGISTRY: Record<ThemeId, ThemeDefinition> = {
  'pastel-cream': {
    id: 'pastel-cream',
    label: 'Pastel',
    dot: '#e07a8f',
    vars: {
      '--bg-canvas': '#fdf6f0',
      '--bg-card': 'rgba(255, 255, 255, 0.78)',
      '--bg-pill': 'rgba(246, 235, 227, 0.86)',
      '--text-primary': '#2d2327',
      '--text-muted': '#7a686f',
      '--accent': '#e07a8f',
      '--accent-soft': 'rgba(224, 122, 143, 0.16)',
      '--border-subtle': 'rgba(224, 122, 143, 0.28)',
    },
  },
  'burgundy-noir': {
    id: 'burgundy-noir',
    label: 'Burgundy',
    dot: '#fb7185',
    vars: {
      '--bg-canvas': '#16090e',
      '--bg-card': 'rgba(34, 14, 22, 0.76)',
      '--bg-pill': 'rgba(56, 23, 37, 0.84)',
      '--text-primary': '#fdf2f8',
      '--text-muted': '#e5b8c9',
      '--accent': '#fb7185',
      '--accent-soft': 'rgba(251, 113, 133, 0.18)',
      '--border-subtle': 'rgba(244, 114, 182, 0.28)',
    },
  },
  'midnight-slate': {
    id: 'midnight-slate',
    label: 'Midnight',
    dot: '#818cf8',
    vars: {
      '--bg-canvas': '#070b14',
      '--bg-card': 'rgba(15, 23, 42, 0.74)',
      '--bg-pill': 'rgba(30, 41, 59, 0.84)',
      '--text-primary': '#f8fafc',
      '--text-muted': '#94a3b8',
      '--accent': '#818cf8',
      '--accent-soft': 'rgba(129, 140, 248, 0.18)',
      '--border-subtle': 'rgba(148, 163, 184, 0.26)',
    },
  },
};

export const THEME_LIST: ThemeDefinition[] = Object.values(THEME_REGISTRY);

export function applyDocumentTheme(themeId: ThemeId): void {
  const root = document.documentElement;
  const def = THEME_REGISTRY[themeId] ?? THEME_REGISTRY['midnight-slate'];
  root.dataset.theme = def.id;

  for (const [key, value] of Object.entries(def.vars)) {
    root.style.setProperty(key, value);
  }
  document.body.style.background = def.vars['--bg-canvas'];
  document.body.style.color = def.vars['--text-primary'];
}