// What people are playing most, checked again every minute. Accounts count by what
// they save; people who aren't signed in send what they've played today now and then.
import { useEffect, useState } from 'react';
import { ask } from './account.js';
import { dayKey, getState, subscribe } from './store.js';
import { EMULATOR } from './emulations.js';

// ---- counting people who aren't signed in: a random id this browser keeps, and
// how long each game was played today. Nothing else about them is sent. ----
const GUEST = 'julios-guest', EVERY = 60000;
export let guest = null;
try { guest = localStorage.getItem(GUEST); if (!/^[a-f0-9]{32}$/.test(guest || '')) { guest = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(GUEST, guest); } } catch { guest = null; }
let told = '', wait = 0;
function tell(leaving = false) {
  clearTimeout(wait); wait = 0;
  const s = getState(), day = dayKey(), games = s.days?.[day];
  if (!guest || s.user || !s.remember || !games) return;
  const list = Object.fromEntries(Object.entries(games).filter(([, n]) => n >= 30).map(([k, n]) => [k, Math.round(n)]));
  const said = JSON.stringify([day, list]);
  if (said === told || !Object.keys(list).length) return;
  told = said;
  ask('trending', 'POST', { guest, day, games: list }, leaving).catch(() => { told = ''; });
}
// (at most once a minute while playing, and once more on the way out)
subscribe(() => { if (!wait) wait = setTimeout(tell, EVERY); });
window.addEventListener('pagehide', () => tell(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) tell(true); });

let last = [];     // kept, so coming back to the page shows it at once
// (one ask a minute however many pages show it: Explore stays built behind the Search page)
let fetchedAt = 0, inflight = null;
function latest() {
  if (Date.now() - fetchedAt < 50000) return Promise.resolve(last);
  inflight ||= fetch('/api/trending')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (Array.isArray(d?.games)) { last = d.games; fetchedAt = Date.now(); } return last; })
    .finally(() => { inflight = null; });
  return inflight;
}

// `still`: don't change it for now (a game is open over the page, and its card
// has to be there for it to shrink back into)
export function useTrending(data, still) {
  const [slugs, setSlugs] = useState(last);
  useEffect(() => {
    if (still) return undefined;
    let on = true;
    const check = async () => {
      if (document.hidden) return;
      try {
        const games = await latest();
        if (on) setSlugs(games);
      } catch { /* try again in a minute */ }
    };
    // (a moment's wait, so a closing game has landed)
    const first = setTimeout(check, last.length ? 1000 : 0);
    const every = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { on = false; clearTimeout(first); clearInterval(every); document.removeEventListener('visibilitychange', check); };
  }, [still]);
  // Julio's Emulator never shows here, and neither do games someone added to it
  // themselves (they're theirs alone, at /play/emu-...)
  return slugs.filter((s) => s !== EMULATOR && !s.startsWith('emu-')).map((s) => data.bySlug[s]).filter(Boolean).slice(0, 10);
}
