import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useLight } from '../theme.js';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { SearchIcon } from '../components/Nav.jsx';
import { Grid, Row } from '../components/GameCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { inCategory, label, search } from '../data.js';
import { navigate } from '../router.js';
import { usePageShown } from '../pageShown.js';
import Empty from '../components/Empty.jsx';

export default function Search({ data, q: initial }) {
  const [q, setQ] = useState(initial);
  const input = useRef(null);
  // the field shows each key at once; the results catch up right after
  const shown = useDeferredValue(q);
  const results = useMemo(() => search(data, shown), [data, shown]);

  // (the page stays built while you're elsewhere: it keeps your words, and only
  // takes the focus and the address bar while it's the page on screen)
  const on = usePageShown();
  useEffect(() => { if (on) input.current?.focus(); }, [on]);
  // a search from somewhere else (a link, back and forward) replaces what was typed
  const was = useRef(initial);
  useEffect(() => { if (initial !== was.current) { was.current = initial; setQ(initial); } }, [initial]);
  // keep the query in the address bar so it can be shared / survives back
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search', { replace: true, quiet: true }), 250);
    return () => clearTimeout(t);
  }, [q, on]);

  const light = useLight();
  const chips = ['io', 'driving', 'sports', 'puzzle', 'horror', 'fighting'].filter((c) => data.categories.includes(c));

  return (
    <div className="page-inner">
      <div className="search-wrap">
        {/* the same pill as the search over a game: a Lisse pill with a faint hairline just
            outside it (added to what's behind in dark mode, so the edge stays clear) */}
        <Squircle radius={28} className="search-box" ring={{ color: light ? '#000000' : '#ffffff', opacity: light ? 0.08 : 0.1 }}>
          <Icon icon={SearchIcon} size={18} stroke={2} />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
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
          <section className="row">
            <header className="row-head"><h2>{results.length} {results.length === 1 ? 'result' : 'results'}</h2></header>
            <Grid games={results} />
          </section>
        ) : (
          <Empty art="no-results" size={200} title="No results" className="s-empty">No games match “{shown.trim()}”.</Empty>
        )
      ) : (
        <Row title="What Other Users Are Searching For" games={inCategory(data, 'trending').slice(0, 24)} seeAll="/explore/trending" />
      )}
    </div>
  );
}
