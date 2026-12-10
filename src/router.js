// Tiny history-based router.
//   /                 For You (signed in) or Explore
//   /explore          Explore
//   /explore/<cat>    "See all" for a row
//   /search?q=        Search
//   /play/<slug>      Game player (opened over the current page)
//   /header           The header effect on its own, for working on it
import { useSyncExternalStore } from 'react';

const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
window.addEventListener('popstate', emit);

export function parse(loc = window.location) {
  const parts = loc.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'play' && parts[1]) return { page: 'play', slug: parts[1] };
  if (parts[0] === 'explore') return { page: 'explore', category: parts[1] || null };
  if (parts[0] === 'header') return { page: 'header' };
  if (parts[0] === 'search') return { page: 'search', q: new URLSearchParams(loc.search).get('q') || '' };
  return { page: 'home' };
}

let snapshot = window.location.pathname + window.location.search;
export function useRoute() {
  const key = useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => window.location.pathname + window.location.search,
  );
  snapshot = key;
  return parse();
}

export function navigate(path, { replace = false, state = null } = {}) {
  if (path === window.location.pathname + window.location.search) return;
  history[replace ? 'replaceState' : 'pushState'](state, '', path);
  emit();
}

export const back = () => history.back();
