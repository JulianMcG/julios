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
// small and faded and springs open with a slight overshoot, like the Mac's menu bar popovers,
// then tucks quickly away. With Reduce motion, MotionConfig leaves only the fade.
export const POP = {
  initial: { opacity: 0, scale: 0.6 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.8, transition: { duration: 0.12, ease: [0.4, 0, 1, 1] } },
  transition: { type: 'spring', stiffness: 700, damping: 36, opacity: { duration: 0.12 } },
};
