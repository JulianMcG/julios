// What people find through search. Opening a game from a search (the search page or
// the search over a game) counts it once a day for everyone's "What people are
// searching for", by account or by this browser's random guest id, never the words
// typed. The games you open from a search are also kept in this browser alone, as
// your search history.
import { useEffect, useState } from 'react';
import { ask } from './account.js';
import { getState } from './store.js';
import { guest } from './trending.js';
import { EMULATOR } from './emulations.js';

const HISTORY = 'julios-search-history', MAX_HISTORY = 16;
const readHistory = () => { try { const v = JSON.parse(localStorage.getItem(HISTORY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };
const told = new Set();

export function pickedFromSearch(slug) {
  if (!slug || slug === EMULATOR || slug.startsWith('emu-')) return;
  const s = getState();
  if (!s.remember && !s.user) return;        // (keeping no history means none of this either)
  // your search history: the games you opened from a search, newest first, in this browser alone
  try {
    localStorage.setItem(HISTORY, JSON.stringify([slug, ...readHistory().filter((x) => x !== slug)].slice(0, MAX_HISTORY)));
    window.dispatchEvent(new Event('julios-history'));
  } catch { /* private mode */ }
  if (told.has(slug) || (!s.user && !guest)) return;
  told.add(slug);
  ask('searched', 'POST', { guest, slug }).catch(() => told.delete(slug));
}

export function useHistory(data) {
  const [list, setList] = useState(readHistory);
  useEffect(() => {
    const up = () => setList(readHistory());
    window.addEventListener('julios-history', up);
    window.addEventListener('storage', up);
    return () => { window.removeEventListener('julios-history', up); window.removeEventListener('storage', up); };
  }, []);
  return list.map((x) => data.bySlug[x]).filter(Boolean);
}

let last = [];
// everyone's searches, checked again every minute while the page is open
export function useSearched(data, on) {
  const [slugs, setSlugs] = useState(last);
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    const check = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch('/api/searched');
        if (!r.ok) return;
        const { games } = await r.json();
        if (live && Array.isArray(games)) { last = games; setSlugs(games); }
      } catch { /* again in a minute */ }
    };
    check();
    const every = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { live = false; clearInterval(every); document.removeEventListener('visibilitychange', check); };
  }, [on]);
  return slugs.filter((s) => s !== EMULATOR && !s.startsWith('emu-')).map((s) => data.bySlug[s]).filter(Boolean).slice(0, 24);
}
