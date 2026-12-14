import { useEffect, useState } from 'react';

export type UiScaleMode = 'S' | 'M' | 'L';

const STORAGE_KEY = 'nightfall_ui_scale';

const ROOT_PX: Record<UiScaleMode, { desktop: number; mobile: number }> = {
  S: { desktop: 17, mobile: 15.5 },
  M: { desktop: 19.5, mobile: 17.5 },
  L: { desktop: 22.5, mobile: 19.5 },
};

export function useUiScale() {
  const [scale, setScale] = useState<UiScaleMode>(() => {
    if (typeof window === 'undefined') return 'M';
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'S' || saved === 'M' || saved === 'L' ? saved : 'M';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, scale);
    const apply = () => {
      const isMobile = window.innerWidth < 640;
      const px = isMobile ? ROOT_PX[scale].mobile : ROOT_PX[scale].desktop;
      document.documentElement.style.fontSize = `${px}px`;
    };
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [scale]);

  const cycleScale = () => {
    setScale((curr) => (curr === 'S' ? 'M' : curr === 'M' ? 'L' : 'S'));
  };

  return { uiScale: scale, setUiScale: setScale, cycleScale };
}