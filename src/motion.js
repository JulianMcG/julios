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

// How a popover opens from the button that opened it (the ... menu, notifications): it starts
// small and faded and springs open with a small, gentle overshoot, like the Mac's menu bar
// popovers, and closes by shrinking back into the button in 70% of the time it took to open
// (30% faster). With Reduce motion, MotionConfig leaves only the fade.
const OPEN = 0.34, CLOSE = OPEN * 0.7;
export const POP = {
  initial: { opacity: 0, scale: 0.4 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.4, transition: { duration: CLOSE, ease: [0.4, 0, 0.7, 0.4], opacity: { duration: CLOSE * 0.8, ease: 'easeIn' } } },
  transition: { type: 'spring', duration: OPEN, bounce: 0.18, opacity: { duration: OPEN * 0.7, ease: 'easeOut' } },
};
