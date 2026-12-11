// What people with accounts are playing most, checked again every minute.
import { useEffect, useState } from 'react';

let last = [];     // kept, so coming back to the page shows it at once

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
        const r = await fetch('/api/trending');
        if (!r.ok) return;
        const { games } = await r.json();
        if (!on || !Array.isArray(games)) return;
        last = games;
        setSlugs(games);
      } catch { /* try again in a minute */ }
    };
    // (a moment's wait, so a closing game has landed)
    const first = setTimeout(check, last.length ? 1000 : 0);
    const every = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { on = false; clearTimeout(first); clearInterval(every); document.removeEventListener('visibilitychange', check); };
  }, [still]);
  return slugs.map((s) => data.bySlug[s]).filter(Boolean).slice(0, 10);
}
