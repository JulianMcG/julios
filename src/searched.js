// What people find through search. Opening a game from a search (the search page or
// the search over a game) counts it once a day for everyone's "What people are
// searching for", by account or by this browser's random guest id, never the words
// typed. The words you search are kept in this browser alone, as your search history.
import { useEffect, useState } from 'react';
import { ask } from './account.js';
import { getState } from './store.js';
import { guest } from './trending.js';
import { EMULATOR } from './emulations.js';

const HISTORY = 'julios-search-history', MAX_HISTORY = 10;
const readHistory = () => { try { const v = JSON.parse(localStorage.getItem(HISTORY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };
const saveHistory = (list) => {
  try { if (list.length) localStorage.setItem(HISTORY, JSON.stringify(list)); else localStorage.removeItem(HISTORY); } catch { /* private mode */ }
  window.dispatchEvent(new Event('julios-history'));
};
const told = new Set();

export function pickedFromSearch(slug) {
  if (!slug || slug === EMULATOR || slug.startsWith('emu-')) return;
  const s = getState();
  if (!s.remember && !s.user) return;        // (keeping no history means none of this either)
  if (told.has(slug) || (!s.user && !guest)) return;
  told.add(slug);
  ask('searched', 'POST', { guest, slug }).catch(() => told.delete(slug));
}

// your search history: the words you searched, kept in this browser alone
export function remember(term) {
  const t = String(term || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (t.length < 2 || !getState().remember) return;
  saveHistory([t, ...readHistory().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, MAX_HISTORY));
}
export const forget = (term) => saveHistory(readHistory().filter((x) => x !== term));
export const clearHistory = () => saveHistory([]);

export function useHistory() {
  const [list, setList] = useState(readHistory);
  useEffect(() => {
    const up = () => setList(readHistory());
    window.addEventListener('julios-history', up);
    window.addEventListener('storage', up);
    return () => { window.removeEventListener('julios-history', up); window.removeEventListener('storage', up); };
  }, []);
  return list;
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
