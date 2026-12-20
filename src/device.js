// What kind of screen Julio's is on, for laying it out and for the on-screen controls.
//
//   touch      a finger is the pointer (phones, tablets): no hover, and games that need
//              a keyboard get buttons on the screen
//   phone      a small screen, either way up (its short side under 600px): the page nav
//              moves to a tab bar at the bottom, and games fill the screen
//   landscape  wider than tall
//
// (preview copies only: ?touch=1 acts as a touch screen on a computer, to check the
// controls with a mouse; ?touch=0 turns it back off)
import { useSyncExternalStore } from 'react';

const preview = typeof window !== 'undefined' && !/(^|\.)julios\.games$/.test(window.location.hostname);
let forced = null;
if (preview) {
  try {
    const q = new URLSearchParams(window.location.search).get('touch');
    if (q === '1' || q === '0') sessionStorage.setItem('julios:touch', q);
    const s = sessionStorage.getItem('julios:touch');
    if (s === '1') forced = true;
    else if (s === '0') forced = false;
  } catch { /* private mode: just this page */ }
}

const coarse = window.matchMedia('(hover: none) and (pointer: coarse)');
const read = () => {
  const w = window.innerWidth, h = window.innerHeight;
  const touch = forced ?? coarse.matches;
  return { touch, phone: Math.min(w, h) < 600, landscape: w > h, width: w, height: h };
};

let now = read();
let key = '';
const listeners = new Set();
function update() {
  const n = read();
  const k = `${n.touch}|${n.phone}|${n.landscape}|${n.width}|${n.height}`;
  if (k === key) return;
  key = k;
  now = n;
  const c = document.documentElement.classList;
  c.toggle('is-touch', n.touch);
  c.toggle('is-phone', n.phone);
  c.toggle('is-landscape', n.landscape);
  listeners.forEach((l) => l());
}
update();
window.addEventListener('resize', update);
window.addEventListener('orientationchange', () => setTimeout(update, 50));
coarse.addEventListener?.('change', update);

export const getDevice = () => now;
export function useDevice() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => now);
}

// The phone's safe areas (the notch, the home bar, rounded corners), in pixels, read
// from the browser through CSS (see .safe-probe in styles.css).
let probe = null;
export function safeArea() {
  if (!probe) {
    probe = document.createElement('div');
    probe.className = 'safe-probe';
    document.body.appendChild(probe);
  }
  const s = getComputedStyle(probe);
  return { top: parseFloat(s.paddingTop) || 0, right: parseFloat(s.paddingRight) || 0, bottom: parseFloat(s.paddingBottom) || 0, left: parseFloat(s.paddingLeft) || 0 };
}

// A short buzz under the thumb, where the phone can (Android; iPhones don't let pages)
export function buzz(ms = 8) {
  try { navigator.vibrate?.(ms); } catch { /* not allowed */ }
}
