// Small local store for the user, their history and settings.
// It lives in localStorage on the device; account.js copies it to the cloud when
// you're signed in.
import { useSyncExternalStore } from 'react';

const KEY = 'julios:v1';
const initial = {
  user: null,            // { username }; the name is null until a new account picks one
  sync: null,            // where this device and the cloud last agreed (see account.js)
  history: [],           // slugs, most recent first
  favorites: [],         // slugs
  playtime: {},          // slug -> seconds
  days: {},              // '2026-12-09' -> { slug: seconds }, the last couple of weeks
  lastPlayed: {},        // slug -> when (ms)
  tastes: [],            // kinds of game picked on the For You page
  shown: {},             // slug -> days it has been suggested without being played (see recommend.js)
  shownOn: '',           // the day `shown` was last counted
  reports: [],           // { slug, at }
  navPosition: 'top',    // 'top' | 'left'
  ambient: true,         // the glow around games, for every game
  // what's behind your name, and your picture. null is Julio's own
  banner: null,          // { color } | { game: slug } | { top: true } | { own: true }
  avatar: null,          // { game: slug } | { own: true }
  ownBanner: null, ownAvatar: null,    // the pictures you uploaded
  theme: 'dark',         // 'dark' | 'light' | 'auto'
  remember: true,        // keep a history of what you play
  bigText: false, contrast: false, calm: false,   // comfort
  whoAdds: 'all', showOnline: true, showPlaying: true,                 // for friends
};

let state = { ...initial, ...safeLoad() };
// (an uploaded banner used to be kept inside `banner`)
if (state.banner?.src) state = { ...state, ownBanner: state.banner.src, banner: { own: true } };
// (preview copies only: ?theme=light|dark and ?nav=left|top set how the site looks, to check a change)
if (typeof window !== 'undefined' && !/(^|\.)julios\.games$/.test(window.location.hostname)) {
  const q = new URLSearchParams(window.location.search);
  if (['light', 'dark', 'auto'].includes(q.get('theme'))) state = { ...state, theme: q.get('theme') };
  if (['left', 'top'].includes(q.get('nav'))) state = { ...state, navPosition: q.get('nav') };
}
const listeners = new Set();

function safeLoad() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export function setState(update) {
  state = { ...state, ...(typeof update === 'function' ? update(state) : update) };
  let saved = true;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { saved = false; /* storage full or blocked */ }
  listeners.forEach((l) => l());
  return saved;
}

// a day's name in the store, by the clock here
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function getState() { return state; }
export const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

// Signed out: your things leave this device. How the site looks stays as it is.
export function forget() {
  const { theme, navPosition, ambient, bigText, contrast, calm, reports } = state;
  setState({ ...initial, theme, navPosition, ambient, bigText, contrast, calm, reports });
}

export function useStore(select = (s) => s) {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => select(state),
  );
}

export const actions = {
  signIn: (username) => setState({ user: { username } }),
  signOut: () => setState({ user: null }),
  played: (slug) => setState((s) => {
    if (!s.remember) return {};
    const { [slug]: _, ...shown } = s.shown;
    return {
      history: [slug, ...s.history.filter((x) => x !== slug)].slice(0, 40),
      lastPlayed: { ...s.lastPlayed, [slug]: Date.now() },
      shown,
    };
  }),
  toggleTaste: (kind) => setState((s) => ({ tastes: s.tastes.includes(kind) ? s.tastes.filter((k) => k !== kind) : [...s.tastes, kind] })),
  // counted once a day; the count dies down again once a game stops being suggested
  suggested: (slugs) => setState((s) => {
    const day = new Date().toDateString();
    if (s.shownOn === day) return {};
    const shown = {};
    for (const [k, n] of Object.entries(s.shown)) if (n > 1) shown[k] = n - 1;
    for (const k of slugs) shown[k] = (s.shown[k] || 0) + 1;
    return { shown, shownOn: day };
  }),
  addTime: (slug, sec) => setState((s) => {
    if (!s.remember) return {};
    const today = dayKey();
    const kept = Object.entries(s.days).filter(([k]) => k !== today).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 14);
    const day = s.days[today] || {};
    return {
      playtime: { ...s.playtime, [slug]: (s.playtime[slug] || 0) + sec },
      days: { ...Object.fromEntries(kept), [today]: { ...day, [slug]: (day[slug] || 0) + sec } },
    };
  }),
  toggleFavorite: (slug) => setState((s) => ({
    favorites: s.favorites.includes(slug) ? s.favorites.filter((x) => x !== slug) : [slug, ...s.favorites],
  })),
  report: (slug) => setState((s) => ({ reports: [...s.reports, { slug, at: Date.now() }] })),
  clearHistory: () => {
    try { localStorage.removeItem('julios:emu-played'); } catch { /* blocked */ }   // when your emulated games were played
    return setState({ history: [], lastPlayed: {}, playtime: {}, days: {}, shown: {}, shownOn: '' });
  },
  setNav: (navPosition) => setState({ navPosition }),
  toggleAmbient: () => setState((s) => ({ ambient: !s.ambient })),
};
