// Dark, light or whatever the device uses; put on <html> so the CSS can follow.
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { useStore } from './store.js';

const media = window.matchMedia('(prefers-color-scheme: light)');
const listen = (l) => { media.addEventListener('change', l); return () => media.removeEventListener('change', l); };

export function useLight() {
  const theme = useStore((s) => s.theme);
  const device = useSyncExternalStore(listen, () => media.matches);
  return theme === 'light' || (theme === 'auto' && device);
}

// Text size: five steps. (It used to be on or off; "on" was 1.14, the middle step.)
export const TEXT_ZOOM = [1, 1.07, 1.14, 1.21, 1.28];
export const textLevel = (v) => (typeof v === 'number' ? Math.max(0, Math.min(TEXT_ZOOM.length - 1, Math.round(v))) : v ? 2 : 0);

export function useSettings() {
  const bigText = useStore((s) => s.bigText);
  const contrast = useStore((s) => s.contrast);
  const calm = useStore((s) => s.calm);
  const light = useLight();
  useLayoutEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = light ? 'light' : 'dark';
    const size = textLevel(bigText);
    el.classList.toggle('big-text', size > 0);
    el.style.setProperty('--text-zoom', String(TEXT_ZOOM[size]));
    el.classList.toggle('contrast', !!contrast);
    el.classList.toggle('calm', !!calm);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? '#f5f5f7' : '#101115');
  }, [light, bigText, contrast, calm]);
}
