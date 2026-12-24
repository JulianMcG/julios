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
  const href = window.location.href;
  setTimeout(() => window.gtag?.('event', 'page_view', { page_location: href, page_title: document.title }), 300);   // (after the tab title catches up)
}
window.addEventListener('popstate', () => { emit(); count(); });

// (an address with a stray % in it can't be decoded)
const decode = (x) => { try { return decodeURIComponent(x); } catch { return x; } };

export function parse(loc = window.location) {
  const parts = loc.pathname.split('/').filter(Boolean).map(decode);
  if (!parts.length || loc.pathname === '/index.html') return { page: 'home' };
  if (parts[0] === 'play' && parts[1]) return { page: 'play', slug: parts[1] };
  if (parts[0] === 'explore') return { page: 'explore', category: parts[1] || null };
  if (parts[0] === 'dev' && !parts[1]) return { page: 'dev' };
  if (parts[0] === 'header') return { page: 'header' };
  if (parts[0] === 'toasts') return { page: 'toasts' };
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
  history[replace ? 'replaceState' : 'pushState'](state, '', path);
  if (!quiet) { emit(); count(); }
}

export const back = () => history.back();
