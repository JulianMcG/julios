// What people find through search. Opening a game from a search (the search page or
// the search over a game) counts it once a day for everyone's "What people are
// searching for", by account or by this browser's random guest id, never the words
// typed. It's also kept in this browser alone as your recent searches.
import { useEffect, useState } from 'react';
import { ask } from './account.js';
import { getState } from './store.js';
import { guest } from './trending.js';
import { EMULATOR } from './emulations.js';

const RECENT = 'julios-recent-searches', MAX_RECENT = 12;
const readRecent = () => { try { const v = JSON.parse(localStorage.getItem(RECENT) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };
const told = new Set();

export function pickedFromSearch(slug) {
  if (!slug || slug === EMULATOR || slug.startsWith('emu-')) return;
  const s = getState();
  if (!s.remember && !s.user) return;        // (keeping no history means none of this either)
  try {
    localStorage.setItem(RECENT, JSON.stringify([slug, ...readRecent().filter((x) => x !== slug)].slice(0, MAX_RECENT)));
    window.dispatchEvent(new Event('julios-recent'));
  } catch { /* private mode */ }
  if (told.has(slug) || (!s.user && !guest)) return;
  told.add(slug);
  ask('searched', 'POST', { guest, slug }).catch(() => told.delete(slug));
}

export function clearRecent() {
  try { localStorage.removeItem(RECENT); } catch { /* */ }
  window.dispatchEvent(new Event('julios-recent'));
}

export function useRecent(data) {
  const [list, setList] = useState(readRecent);
  useEffect(() => {
    const up = () => setList(readRecent());
    window.addEventListener('julios-recent', up);
    window.addEventListener('storage', up);
    return () => { window.removeEventListener('julios-recent', up); window.removeEventListener('storage', up); };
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
