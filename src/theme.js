// Dark, light or whatever the device uses; put on <html> so the CSS can follow.
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { useStore } from './store.js';

const media = window.matchMedia('(prefers-color-scheme: light)');
const listen = (l) => { media.addEventListener('change', l); return () => media.removeEventListener('change', l); };

export function useLight() {
  const theme = useStore((s) => s.theme);
  const device = useSyncExternalStore(listen, () => media.matches);
  if (/forcelight/.test(location.search)) return true;   // TEST BRANCH ONLY, never merge
  return theme === 'light' || (theme === 'auto' && device);
}

export function useSettings() {
  const st = useStore((s) => s);
  const light = useLight();
  useLayoutEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = light ? 'light' : 'dark';
    el.classList.toggle('fade-opt', /fade=opt/.test(location.search));   // TEST BRANCH ONLY
    el.classList.toggle('big-text', st.bigText);
    el.classList.toggle('contrast', st.contrast);
    el.classList.toggle('calm', st.calm);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? '#f5f5f7' : '#101115');
  }, [light, st.bigText, st.contrast, st.calm]);
}
