import { useEffect, useMemo, useRef, useState } from 'react';
import { useLight } from '../theme.js';
import { Search01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { Grid, Row } from '../components/GameCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { inCategory, label, search } from '../data.js';
import { navigate } from '../router.js';

export default function Search({ data, q: initial }) {
  const [q, setQ] = useState(initial);
  const input = useRef(null);
  const results = useMemo(() => search(data, q), [data, q]);

  useEffect(() => { input.current?.focus(); }, []);
  // keep the query in the address bar so it can be shared / survives back
  useEffect(() => {
    const t = setTimeout(() => navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search', { replace: true }), 250);
    return () => clearTimeout(t);
  }, [q]);

  const light = useLight();
  const chips = ['io', 'driving', 'sports', 'puzzle', 'horror', 'fighting'].filter((c) => data.categories.includes(c));

  return (
    <div className="page-inner">
      <div className="search-wrap">
        <Squircle radius={22} className="search-box" border={light ? '#000000' : '#ffffff'} borderOpacity={0.1}>
          <Icon icon={Search01Icon} size={20} />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search for games…"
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
      {q.trim() ? (
        results.length ? (
          <section className="row">
            <header className="row-head"><h2>{results.length} {results.length === 1 ? 'result' : 'results'}</h2></header>
            <Grid games={results} />
          </section>
        ) : (
          <p className="muted empty">No games match “{q}”.</p>
        )
      ) : (
        <Row title="What Other Users Are Searching For" games={inCategory(data, 'trending').slice(0, 24)} seeAll="/explore/trending" />
      )}
    </div>
  );
}
