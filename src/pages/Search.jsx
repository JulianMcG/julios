import { useContext, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { take } from '../searchHandoff.js';
import { pickedFromSearch, useHistory, useSearched } from '../searched.js';
import { useTrending } from '../trending.js';
import { useLight } from '../theme.js';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { SearchIcon } from '../components/Nav.jsx';
import { Grid, PlayerContext, Row } from '../components/GameCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { label, search } from '../data.js';
import { navigate } from '../router.js';
import { usePageShown } from '../pageShown.js';
import Empty from '../components/Empty.jsx';
import { focusSoon } from '../focusSoon.js';

export default function Search({ data, q: initial }) {
  const [q, setQ] = useState(initial);
  const input = useRef(null);
  // the field shows each key at once; the results catch up right after
  const shown = useDeferredValue(q);
  const results = useMemo(() => search(data, shown), [data, shown]);

  // (the page stays built while you're elsewhere: it keeps your words, and only
  // takes the focus and the address bar while it's the page on screen)
  const on = usePageShown();
  useEffect(() => (on ? focusSoon(() => input.current) : undefined), [on]);
  // a search from somewhere else (a link, back and forward) replaces what was typed
  const was = useRef(initial);
  useEffect(() => { if (initial !== was.current) { was.current = initial; setQ(initial); } }, [initial]);
  // keep the query in the address bar so it can be shared / survives back
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search', { replace: true, quiet: true }), 250);
    return () => clearTimeout(t);
  }, [q, on]);

  // opened with Enter from the search over a game: the bar flies from that pill into
  // its place, with a little springy overshoot, and the chips fade in after it
  const wrap = useRef(null);
  const box = useRef(null);
  useLayoutEffect(() => {
    if (!on) return;
    const f = take();
    const w = wrap.current, b = box.current;
    if (!f || !w || !b || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = b.getBoundingClientRect();
    if (!r.width) return;
    const base = getComputedStyle(w).transform;
    const start = base === 'none' ? '' : base;
    const dx = f.left - r.left, dy = f.top - r.top, sx = f.width / r.width, sy = f.height / r.height;
    // over everything while it flies, the game and the bar closing included
    w.style.position = 'relative';
    w.style.zIndex = '100';
    const fly = w.animate(
      [{ transform: `${start} translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, transformOrigin: '0 0' },
       { transform: start || 'none', transformOrigin: '0 0' }],
      { duration: 460, easing: 'cubic-bezier(0.3, 1.25, 0.45, 1)' },
    );
    const land = () => { w.style.position = ''; w.style.zIndex = ''; };
    fly.onfinish = land;
    fly.oncancel = land;
    w.querySelector('.chips')?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 460, easing: 'ease-out' });
  }, [on]);

  // Enter opens the first result, flying from its card like a click would
  const { openGame } = useContext(PlayerContext);
  const resultsEl = useRef(null);
  const openFirst = () => {
    const first = search(data, q)[0];
    if (!first) return;
    pickedFromSearch(first.slug);
    const thumb = resultsEl.current?.querySelector(`[data-thumb="${CSS.escape(first.slug)}"]`);
    openGame(first.slug, thumb?.getBoundingClientRect());
  };
  const history = useHistory(data);
  // everyone's searches first; until there are enough, trending games fill the rest
  const searchedOnly = useSearched(data, on);
  const trendingNow = useTrending(data, !on);
  const searched = useMemo(() => {
    const seen = new Set();
    return [...searchedOnly, ...trendingNow].filter((g) => !seen.has(g.slug) && seen.add(g.slug)).slice(0, 24);
  }, [searchedOnly, trendingNow]);
  // a game opened from the results counts as found through search, and goes into your
  // search history
  const fromResults = (e) => {
    const a = e.target.closest?.('a[href^="/play/"]');
    if (!a) return;
    pickedFromSearch(decodeURIComponent(a.getAttribute('href').slice(6)));
  };

  const light = useLight();
  const chips = ['io', 'driving', 'sports', 'puzzle', 'horror', 'fighting'].filter((c) => data.categories.includes(c));

  return (
    <div className="page-inner">
      <div className="search-wrap" ref={wrap}>
        {/* the same pill as the search over a game, with the page's usual faint edge */}
        <Squircle ref={box} radius={28} className="search-box" border={light ? '#000000' : '#ffffff'} borderOpacity={0.1}>
          <Icon icon={SearchIcon} size={18} stroke={2} />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { e.preventDefault(); openFirst(); } }}
            placeholder="Search for games"
            aria-label="Search for games"
            spellCheck={false}
          />
          {q && (
            <button type="button" className="clear" onClick={() => { setQ(''); input.current?.focus(); }} aria-label="Clear search">
              <Icon icon={Cancel01Icon} size={18} />
            </button>
          )}
        </Squircle>
        <div className="chips">
          {chips.map((c) => (
            <Squircle as="button" radius={15} border={light ? '#000000' : '#ffffff'} borderOpacity={0.15} type="button" key={c} className="chip" onClick={() => setQ(label(c))}><span className="lbl">{label(c)}</span></Squircle>
          ))}
        </div>
      </div>
      {shown.trim() ? (
        results.length ? (
          <section className="row" ref={resultsEl} onClickCapture={fromResults} onAuxClickCapture={fromResults}>
            <header className="row-head"><h2>{results.length} {results.length === 1 ? 'result' : 'results'}</h2></header>
            <Grid games={results} />
          </section>
        ) : (
          <Empty art="no-results" size={200} title="No results" className="s-empty">No games match “{shown.trim()}”.</Empty>
        )
      ) : (
        <>
          <Row title="Search history" games={history} />
          {/* everyone's searches from the last day (then the week), refreshed every minute,
              topped up with trending games while there are few */}
          <Row title="What other users are searching for" games={searched} />
        </>
      )}
    </div>
  );
}
