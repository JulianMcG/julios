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
// a little small and faded and springs open quickly with a small, gentle overshoot, like the Mac's menu bar popovers,
// then shrinks back into it when it closes. With Reduce motion, MotionConfig leaves only the fade.
export const POP = {
  initial: { opacity: 0, scale: 0.6 },
  animate: { opacity: 1, scale: 1 },
  // closing mirrors opening: it shrinks back toward its button as it fades
  exit: { opacity: 0, scale: 0.6, transition: { duration: 0.18, ease: [0.4, 0, 0.8, 0.6] } },
  // unhurried but not slow (it settles in about a third of a second) with a small, soft overshoot (about 2%); the fade takes a little
  // longer than the growth, so it comes in gently
  transition: { type: 'spring', stiffness: 520, damping: 30, opacity: { duration: 0.24, ease: 'easeOut' } },
};
