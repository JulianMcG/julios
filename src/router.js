// Tiny history-based router.
//   /                 For You (signed in) or Explore
//   /explore          Explore
//   /explore/<cat>    "See all" for a row
//   /search?q=        Search
//   /play/<slug>      Game player (opened over the current page)
//   /dev              The developer panel, for developers
//   /terms, /privacy  Terms of Service, Privacy Policy
//   /contact          Contact us: a message to Julian
//   anything else     A 404
//   /header           The header effect on its own, for working on it
//   /toasts           Every toast, for working on them (temporary)
//   /like-lab         Like button animations to pick from (temporary)
import { useSyncExternalStore } from 'react';

const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

// Google Analytics: the page load counts itself; each page change in the app is sent
// here, once (the search box rewriting its words into the address isn't a new page)
let counted = window.location.pathname + window.location.search;
function count() {
  const path = window.location.pathname + window.location.search;
  if (path === counted) return;
  counted = path;
  document.getElementById('page-about')?.remove();   // (the first page's own words, from scripts/seo.js)
  const href = window.location.href;
  setTimeout(() => window.gtag?.('event', 'page_view', { page_location: href, page_title: document.title }), 300);   // (after the tab title catches up)
}
// A classic Mac's page is cross-origin isolated (see Player.jsx), and other games can't load
// on such a page, so the app leaves it with a fresh load of wherever it goes
const macPath = (path) => /^\/play\/emu-[^/?]+\?(.*&)?mac(=|&|$)/.test(path);
const leavesMac = (path) => window.crossOriginIsolated && !macPath(path);
window.addEventListener('popstate', () => {
  if (leavesMac(window.location.pathname + window.location.search)) { window.location.reload(); return; }
  emit(); count();
});

// (an address with a stray % in it can't be decoded)
const decode = (x) => { try { return decodeURIComponent(x); } catch { return x; } };

const LIVE = /(^|\.)julios\.games$/.test(window.location.hostname);
export function parse(loc = window.location) {
  const parts = loc.pathname.split('/').filter(Boolean).map(decode);
  if (!parts.length || loc.pathname === '/index.html') return { page: 'home' };
  if (parts[0] === 'play' && parts[1]) return { page: 'play', slug: parts[1] };
  if (parts[0] === 'explore') return { page: 'explore', category: parts[1] || null };
  if (parts[0] === 'dev' && !parts[1]) return { page: 'dev' };
  if (parts[0] === 'header') return { page: 'header' };
  // test pages: on previews only, never on julios.games itself
  if (parts[0] === 'toasts' && !LIVE) return { page: 'toasts' };
  if (parts[0] === 'like-lab' && !LIVE) return { page: 'like-lab' };
  if (parts[0] === 'like-math' && !LIVE) return { page: 'like-math' };
  if ((parts[0] === 'terms' || parts[0] === 'privacy' || parts[0] === 'contact') && !parts[1]) return { page: 'legal', doc: parts[0] };
  if (parts[0] === 'search') return { page: 'search', q: new URLSearchParams(loc.search).get('q') || '' };
  return { page: 'missing' };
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

// `quiet`: only change the address (the search box keeping its words there), with
// no page redrawn for it
export function navigate(path, { replace = false, state = null, quiet = false } = {}) {
  if (path === window.location.pathname + window.location.search) return;
  if (leavesMac(path)) { window.location[replace ? 'replace' : 'assign'](path); return; }
  history[replace ? 'replaceState' : 'pushState'](state, '', path);
  if (!quiet) { emit(); count(); }
}

export const back = () => history.back();
