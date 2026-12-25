// Reduce motion: the Comfort setting, or the device's own "reduce motion".
import { useSyncExternalStore } from 'react';
import { getState, useStore } from './store.js';

const media = window.matchMedia('(prefers-reduced-motion: reduce)');
const listen = (l) => { media.addEventListener('change', l); return () => media.removeEventListener('change', l); };

// right now (for code that runs once, like an animation starting)
export const reducedNow = () => !!getState().calm || media.matches;

// and kept up to date as either changes
export function useReduced() {
  const calm = useStore((s) => s.calm);
  const device = useSyncExternalStore(listen, () => media.matches);
  return !!calm || device;
}
