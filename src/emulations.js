// My Emulations: the games someone has dropped into Julio's Emulator. The files
// themselves stay in this browser (IndexedDB, written by public/games/julios-emulator);
// this side only reads the short list beside them in localStorage, and turns each
// one into a game the player can open: /play/emu-<id> plays that file in the emulator.
// The games are never uploaded. (Their saves can follow your account: public/games/julios-emulator, api/saves.js.)
import { useSyncExternalStore } from 'react';

export const EMULATOR = 'julios-emulator';
const KEY = 'julios:emulations';
const PREFIX = 'emu-';
const SHORT = {
  nes: 'NES', snes: 'SNES', n64: 'N64', gb: 'GB', gba: 'GBA', nds: 'DS', vb: 'VB', segaMD: 'MD', segaMS: 'SMS', segaGG: 'GG',
  sega32x: '32X', psx: 'PS1', atari2600: '2600', atari7800: '7800', lynx: 'LYNX', pce: 'PCE', ngp: 'NGP', ws: 'WS', coleco: 'CV',
  dos: 'DOS', mac: 'MAC',
};
// what the More menu's Info and Controls say for the two computers (the consoles have their own menus)
function about(e) {
  if (e.core === 'mac') return `${e.file} on a classic Mac running ${e.disk || 'System 7.5.3'}, from Infinite Mac (infinitemac.org). Drag the game from the bottom of the screen onto the Mac to open it: it goes into the Mac’s Downloads folder. The game stays in this browser and is never uploaded. What you keep on the Mac’s Saved HD stays in this browser too.`;
  if (e.core === 'dos') return `${e.file} on Julio’s Emulator, running in MS-DOS with js-dos. The game stays in this browser and is never uploaded. What the game saves is kept here, and on your account when you’re signed in.`;
  return `${e.file} on Julio’s Emulator. The game stays in this browser and is never uploaded.`;
}
const KEYS_NOTE = {
  mac: 'Your mouse and keyboard work like they would on the Mac itself. Click the screen first so it takes your typing.',
  dos: 'Your keyboard works like it would on the real computer, and so does the mouse in games that use one. Click the screen first so it takes your typing.',
};

const listeners = new Set();
let raw = null, list = [];
function read() {
  let now = null;
  try { now = localStorage.getItem(KEY); } catch { /* blocked */ }
  if (now !== raw) {
    raw = now;
    try { list = (JSON.parse(now) || []).map(toGame); } catch { list = []; }
  }
  return list;
}
const emit = () => { read(); listeners.forEach((l) => l()); };
// the emulator runs in a frame of this site, so its changes arrive as storage events
window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) emit(); });

const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// a tile of its own: the game's colour, its system and its first letters
function icon(e) {
  const h = e.hue ?? 250, sys = SHORT[e.core] || '';
  const letters = esc((e.name.match(/[A-Za-z0-9]/g) || ['?']).slice(0, 2).join('').toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 70% 58%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360} 60% 24%)"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><text x="150" y="172" text-anchor="middle" font-family="system-ui,sans-serif" font-size="96" font-weight="600" fill="#fff">${letters}</text><text x="150" y="250" text-anchor="middle" font-family="system-ui,sans-serif" font-size="30" font-weight="600" fill="#fff" opacity="0.7">${esc(sys)}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
function toGame(e) {
  const t = Array.isArray(e.tint) ? `rgb(${e.tint.map((v) => v | 0).join(' ')})` : null;
  return {
    slug: PREFIX + e.id,
    name: e.name,
    categories: [],
    tags: [],
    // its box art or the picture chosen for it in the emulator, else a tile of its own
    icon: typeof e.icon === 'string' && e.icon.startsWith('data:image/') ? e.icon : icon(e),
    color: [t || `hsl(${e.hue ?? 250} 70% 58%)`],
    description: about(e),
    controlsNote: KEYS_NOTE[e.core] || null,
    src: `/games/${EMULATOR}/index.html?rom=${encodeURIComponent(e.id)}${e.core === 'mac' ? '&mac=1' : ''}`,
    counts: EMULATOR,           // plays, time, favourites and what friends see count toward the emulator
    emulation: true,
    core: e.core,
    file: e.file,
  };
}

export const emulations = () => read();
export const isEmulation = (slug) => typeof slug === 'string' && slug.startsWith(PREFIX);
export const emulation = (slug) => (isEmulation(slug) ? read().find((g) => g.slug === slug) || null : null);
export function useEmulations() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, read);
}
export const refreshEmulations = emit;

// when each of your games was last played, on this computer (for Jump back in; plays themselves count toward the emulator)
const PLAYED = 'julios:emu-played';
let playedRaw = null, played = {};
function readPlayed() {
  let now = null;
  try { now = localStorage.getItem(PLAYED); } catch { /* blocked */ }
  if (now !== playedRaw) { playedRaw = now; try { played = JSON.parse(now) || {}; } catch { played = {}; } }
  return played;
}
export function markPlayed(slug) {
  const next = { ...readPlayed(), [slug]: Date.now() };
  try { localStorage.setItem(PLAYED, JSON.stringify(next)); } catch { /* storage full */ }
  emit();
}
export function useEmuPlayed() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, readPlayed);
}

// the one just added, for its row to bring into view once the page is back
let justAdded = null;
export const markAdded = (slug) => { justAdded = slug; };
export const takeAdded = () => { const s = justAdded; justAdded = null; return s; };
