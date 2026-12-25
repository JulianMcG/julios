import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { Grid, PlayerContext } from '../components/GameCard.jsx';
import { FlowPanel } from '../components/FeatureCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { GlidePills } from '../components/PillGlide.jsx';
import Empty from '../components/Empty.jsx';
import { inCategory, label } from '../data.js';
import { back, navigate } from '../router.js';
import { useLight } from '../theme.js';
import { reducedNow } from '../motion.js';

// A row's "See all" page (/explore/<genre>, /explore/all, /explore/new): the genre's name
// and a line about it, the week's three most played games in it on picture cards, then
// every game in it, most played first, newest first or A to Z.

const SUMS = {
  all: 'Every game on Julio’s, in one place.',
  new: 'Games added in the last few days.',
  adventure: 'Big worlds to explore.',
  arcade: 'Quick to learn, hard to put down.',
  chance: 'Leave it to luck.',
  driving: 'Race, drift and crash.',
  educational: 'Learn something while you play.',
  fighting: 'Duels, brawls and battles.',
  holiday: 'Festive games for the season.',
  horror: 'Best played with the lights on.',
  idle: 'Games that keep going while you’re away.',
  io: 'Huge online games against players everywhere.',
  'julios-originals': 'Games made for Julio’s.',
  party: 'Quick, silly games that are better with friends.',
  puzzle: 'Games that make you think.',
  sports: 'Soccer, basketball, golf and more.',
  story: 'Games with a story to tell.',
  strategy: 'Plan ahead and outsmart everyone.',
  'tower-defense': 'Hold the line, one tower at a time.',
  trivia: 'Test what you know.',
};

const byName = new Intl.Collator().compare;
const SORTS = [['popular', 'Popular'], ['newest', 'Newest'], ['az', 'A–Z']];
// (the order you last picked carries over to the next genre you open)
let lastSort = 'popular';

// how much each game was played this week (from Explore's numbers): players, then time
function ranker(stats) {
  const all = stats?.games || {};
  const players = (g) => all[g.slug]?.[0] || 0;
  const secs = (g) => all[g.slug]?.[3] || 0;
  return { players, byPlay: (a, b) => players(b) - players(a) || secs(b) - secs(a) || byName(a.name, b.name) };
}
const added = (g) => (g.added ? Date.parse(g.added) : 0);
function sorted(games, sort, rank) {
  if (sort === 'az') return [...games].sort((a, b) => byName(a.name, b.name));
  if (sort === 'newest') return [...games].sort((a, b) => added(b) - added(a) || byName(a.name, b.name));
  return [...games].sort(rank.byPlay);
}

// a gentle rise into place (nothing with Reduce motion)
const rise = (el, delay = 0, y = 8) => {
  if (!el || reducedNow()) return;
  el.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }],
    { duration: 380, delay, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'backwards' });
};

export default function Genre({ data, category, fresh, stats, ready }) {
  const light = useLight();
  const { openGame } = useContext(PlayerContext);
  const isNew = category === 'new';
  const games = useMemo(() => (category === 'all' ? data.games : isNew ? fresh : inCategory(data, category)), [data, category, isNew, fresh]);
  const title = { all: 'All Games', new: 'New' }[category] || label(category);
  const rank = useMemo(() => ranker(stats), [stats]);

  // (no Popular until the week's numbers are in, or if they never come)
  const sorts = stats ? SORTS : SORTS.filter(([k]) => k !== 'popular');
  const [pick, setPick] = useState(lastSort);
  const sort = isNew ? 'new' : sorts.some(([k]) => k === pick) ? pick : 'az';
  const choose = (k) => { lastSort = k; setPick(k); };
  const list = useMemo(() => (isNew ? games : sorted(games, sort, rank)), [games, sort, rank, isNew]);

  // the week's three most played, when the genre is big enough for it to mean something
  const top = useMemo(() => {
    if (isNew || !stats || games.length < 8) return [];
    const best = [...games].sort(rank.byPlay).slice(0, 3);
    return best.length === 3 && best.every((g) => rank.players(g) > 0) ? best : [];
  }, [games, stats, rank, isNew]);
  const where = category === 'all' ? 'on Julio’s' : `in ${title}`;

  // the page comes in: the heading, then the cards, then the games, each rising a little
  // (once, when it's first built: going back to a page you've been to just shows it)
  const head = useRef(null);
  const spots = useRef(null);
  const all = useRef(null);
  const shown = ready || isNew;
  const came = useRef(false);
  useLayoutEffect(() => {
    if (came.current || !shown) return;
    came.current = true;
    rise(head.current, 0, 6);
    rise(spots.current, 60);
    rise(all.current, top.length ? 120 : 60);
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  // a new order: the games fade up in it
  const was = useRef(sort);
  useLayoutEffect(() => {
    if (was.current === sort) return;
    was.current = sort;
    rise(all.current?.querySelector('.grid'), 0, 6);
  }, [sort]);

  // back to Explore the way you came (where you were on it), or to Explore if you came
  // straight here
  const leave = () => (window.history.state?.back ? back() : navigate('/explore'));
  const play = (g, el) => openGame(g.slug, el?.querySelector('.flow-panel')?.getBoundingClientRect());

  return (
    <div className="page-inner genre">
      <header className="genre-head" ref={head}>
        <Squircle as="button" radius={14} border={light ? '#000000' : '#ffffff'} borderOpacity={0.15} type="button" className="see-all back-pill" onClick={leave}>
          <Icon icon={ArrowLeft01Icon} size={14} /><span className="lbl">Explore</span>
        </Squircle>
        <h1 className="genre-title">{title}</h1>
        {SUMS[category] && <p className="genre-sum">{SUMS[category]}</p>}
      </header>

      {shown && top.length > 0 && (
        <section className="row genre-top" ref={spots}>
          <header className="row-head"><h2>Most played this week</h2></header>
          <div className="spots">
            {top.map((g, k) => (
              <div key={g.slug} className="spot" onClick={(e) => play(g, e.currentTarget)}>
                <FlowPanel game={g} live words={1} thumb={56} kicker={`#${k + 1} ${where}`} onPlay={(slug, panel) => openGame(slug, panel?.getBoundingClientRect())} />
              </div>
            ))}
          </div>
        </section>
      )}

      {shown && (
        <section className="row genre-all" ref={all}>
          <header className="row-head">
            <h2>{list.length} {list.length === 1 ? 'game' : 'games'}</h2>
            {!isNew && list.length > 1 && (
              <GlidePills layout={`sort-${category}`} className="sort-pick" label="Order" radius={18} fill={14} value={sort} onChange={choose} options={sorts} />
            )}
          </header>
          {list.length ? <Grid games={list} /> : (
            <Empty art="no-results" size={180} title="Nothing new right now" className="s-empty">New games show up here for a few days after they’re added.</Empty>
          )}
        </section>
      )}
    </div>
  );
}
