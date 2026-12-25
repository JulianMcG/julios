import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react';
import { useStore } from '../store.js';
import { PlayerContext, Row } from '../components/GameCard.jsx';
import { FlowPanel } from '../components/FeatureCard.jsx';
import Genre from './Genre.jsx';
import { Squircle } from '../components/ui.jsx';
import { christmasRun, dailyPicks, holidayGames } from '../data.js';
import { useRoute } from '../router.js';
import { useTrending } from '../trending.js';
import { apart, planExplore, useExploreStats } from '../explore.js';
import { NEW_ENOUGH, newest } from '../fresh.js';
import Hero from '../components/Hero.jsx';
import MyEmulations from '../components/MyEmulations.jsx';
import { useWelcoming } from '../components/Welcome.jsx';
import { reducedNow } from '../motion.js';

// Today's five picks: one big card in the middle, its neighbours turned away at
// the sides, on an endless loop. Click a neighbour or wait and the row glides
// along. Scroll or drag it sideways and the cards straighten into a flat strip,
// all of them in full, then curl back once it comes to rest.
const FLOW_SPRING = { type: 'spring', stiffness: 170, damping: 26, mass: 0.9 };
const OPEN = { type: 'spring', stiffness: 190, damping: 27 };     // straightening out
const CURL = { type: 'spring', stiffness: 120, damping: 21 };     // and curling back
const FLOW_GAP = 16;
// half the on-screen width of a turned side card, as a share of a card's width
const SIDE_HALF = 0.33;   // (after the side squish below)
// side cards are squished sideways a little, on top of shrinking
const SIDE_SQUISH = 0.86;
// when straightened, the row steps back a little so more of it fits
const FLAT_SCALE = 0.82;

const mod = (a, n) => ((a % n) + n) % n;
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function flowWidth(vw) {
  // a little narrower than wide-screen: the game art is square, so a wide card
  // stretches and blurs it
  return vw <= 760 ? vw * 0.84 : Math.min(560, vw * 0.5);
}

function Featured({ data }) {
  const { openGame } = useContext(PlayerContext);
  const picks = useMemo(() => dailyPicks(data, 5), [data]);
  const [i, setI] = useState(0);             // the card in the middle (a place in `cards`)
  const [hold, setHold] = useState(false);
  const [moving, setMoving] = useState(false);   // being scrolled or dragged
  const [away, setAway] = useState(false);       // nobody can see it: scrolled off, or a game's over it
  const hi = useWelcoming();                      // the first-visit hello is over it
  const box = useRef(null);
  useEffect(() => {
    let seen = true;
    const look = () => setAway(!seen || document.hidden || document.documentElement.classList.contains('player-open'));
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; look(); });
    io.observe(box.current);
    const mo = new MutationObserver(look);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', look);
    return () => { io.disconnect(); mo.disconnect(); document.removeEventListener('visibilitychange', look); };
  }, []);
  const [vw, setVw] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setVw(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const W = flowWidth(vw);
  const flatStep = (W + FLOW_GAP * 1.4) * FLAT_SCALE;
  // enough cards that, laid flat, a card only ever wraps round out of sight
  const loops = picks.length > 1 ? Math.max(1, Math.ceil((vw + W) / (flatStep * picks.length))) : 1;
  const cards = useMemo(() => Array.from({ length: loops }, () => picks).flat(), [picks, loops]);
  const n = cards.length;

  const at = useMotionValue(0);        // where the row is: 0 is the first card, 1 the next, and on forever
  const flat = useMotionValue(0);      // 0 curled, 1 straightened
  const goal = useRef(0);              // where it is heading
  const gliding = useRef(false);       // (a glide has already said which card is next)
  const idle = useRef(null);
  const stage = useRef(null);
  const dragged = useRef(false);
  const start = useRef(null);          // where a drag began

  // (only tells React when the middle card actually changes, not on every frame of a glide)
  const shownI = useRef(0);
  shownI.current = i;
  useMotionValueEvent(at, 'change', (v) => { if (gliding.current) return; const c = mod(Math.round(v), n); if (c !== shownI.current) { shownI.current = c; setI(c); } });
  useEffect(() => () => clearTimeout(idle.current), []);
  // the window resized and the loop holds more or fewer cards: the card in the middle
  // is still the one the row is at (it could have been left past the end, with no card lit)
  useEffect(() => { const c = mod(Math.round(at.get()), n || 1); shownI.current = c; setI(c); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps

  // (reduce motion: the row snaps from card to card, and never straightens or curls)
  const glide = (to, spring = FLOW_SPRING) => {
    goal.current = to;
    gliding.current = true;
    setI(mod(to, n));
    if (reducedNow()) { at.jump(to); gliding.current = false; }
    else animate(at, to, spring);
  };
  const open = () => {
    clearTimeout(idle.current);
    gliding.current = false;
    setMoving(true);
    if (!reducedNow()) animate(flat, 1, OPEN);
  };
  const settle = (to = Math.round(goal.current), spring) => {
    clearTimeout(idle.current);
    glide(to, spring);
    setMoving(false);
    if (reducedNow()) flat.jump(0);
    else animate(flat, 0, CURL);
  };

  // sideways scrolling (React's own onWheel can't stop the browser going back a page)
  useEffect(() => {
    const el = stage.current;
    if (!el || n < 2) return undefined;
    const onWheel = (e) => {
      // a mouse wheel with Shift held counts as sideways too
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (Math.abs(dx) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return;
      e.preventDefault();
      // the first nudge picks it up from wherever it is
      if (gliding.current) { at.stop(); goal.current = at.get(); }
      open();
      const px = e.deltaMode === 1 ? dx * 16 : dx;
      goal.current += px / flatStep;
      if (reducedNow()) at.jump(goal.current);
      else animate(at, goal.current, { type: 'spring', stiffness: 900, damping: 60 });   // (just enough to smooth out the steps)
      idle.current = setTimeout(() => settle(), 170);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [n, flatStep]); // eslint-disable-line react-hooks/exhaustive-deps

  // (steady handlers, so a card only redraws when its own props change)
  const latest = useRef(null);
  latest.current = { settle, openGame };
  const pick = useCallback((by) => { latest.current.settle(Math.round(at.get()) + by); }, [at]);
  const play = useCallback((slug, el) => latest.current.openGame(slug, el?.getBoundingClientRect()), []);

  if (!n) return null;
  return (
    <section ref={box} className={`flow${moving ? ' moving' : ''}`} aria-roledescription="carousel" aria-label="Featured today"
      onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)}>
      <motion.div
        ref={stage}
        className="flow-stage"
        onPointerDownCapture={() => { dragged.current = false; }}
        onClickCapture={(e) => { if (dragged.current) { e.stopPropagation(); e.preventDefault(); dragged.current = false; } }}
        onPanStart={(e, info) => {
          if (n < 2 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) { start.current = null; return; }
          dragged.current = true;
          at.stop();
          start.current = at.get() + info.offset.x / flatStep;
          open();
        }}
        onPan={(e, info) => {
          if (start.current == null) return;
          goal.current = start.current - info.offset.x / flatStep;
          at.set(goal.current);
        }}
        onPanEnd={(e, info) => {
          if (start.current == null) return;
          start.current = null;
          // let go with a flick and it carries on that way, at that speed
          const speed = -info.velocity.x / flatStep;
          const to = Math.round(goal.current + Math.max(-1.5, Math.min(1.5, speed * 0.28)));
          settle(to, { ...FLOW_SPRING, stiffness: 110, velocity: speed });
        }}
      >
        {cards.map((g, k) => (
          <FlowCard key={`${g.slug}-${Math.floor(k / picks.length)}`} game={g} k={k} n={n} at={at} flat={flat} W={W} flatStep={flatStep}
            centre={k === i} onPick={pick} onPlay={play} />
        ))}
      </motion.div>
      <div className="flow-dots">
        {picks.map((p, k) => {
          const here = i % picks.length;
          return (
            <button key={p.slug} type="button" aria-label={`Show ${p.name}`} className={`dot${k === here ? ' on' : ''}`}
              onClick={() => { let d = mod(k - here, picks.length); if (d > picks.length / 2) d -= picks.length; glide(Math.round(goal.current) + d); }}>
              {/* fills up over 7 s, then the row moves on; waits while the pointer is on the row, and while
                  it can't be seen (so it isn't turning cards behind a game) */}
              {k === here && <span className="dot-fill" style={{ animationPlayState: hold || moving || away || hi ? 'paused' : 'running' }} onAnimationEnd={() => { if (n > 1) glide(Math.round(goal.current) + 1); }} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

// One card, placed by how far it is from the middle of the row (…, -1 left, 1
// right, …) and by how straightened out the row is.
const FlowCard = memo(function FlowCard({ game, k, n, at, flat, W, flatStep, centre, onPick, onPlay }) {
  const place = (v) => mod(k - v + n / 2, n) - n / 2;
  const use = (fn) => useTransform([at, flat], ([v, f]) => fn(place(v), f));   // eslint-disable-line react-hooks/rules-of-hooks
  const side = (p) => Math.min(1, Math.abs(p));
  const x = use((p, f) => p * mix(W * 0.5 + FLOW_GAP * 1.5 + W * SIDE_HALF, flatStep, f));
  const rotateY = use((p, f) => Math.sign(p) * side(p) * -28 * (1 - f));
  const scale = use((p, f) => mix(mix(1, 0.74, side(p)), FLAT_SCALE, f));
  const scaleX = use((p, f) => mix(mix(1, SIDE_SQUISH, side(p)), 1, f));
  const opacity = use((p, f) => Math.max(clamp01(2 - Math.abs(p)), clamp01(f * 1.5)));
  const zIndex = use((p) => (Math.abs(p) < 0.5 ? 2 : 1));
  // side cards are greyed out, and only a picture, until the row is straightened
  const dim = use((p, f) => side(p) * (1 - clamp01(f)));
  const words = useTransform(dim, (d) => clamp01(1 - d * 1.6));
  const visibility = useTransform(opacity, (o) => (o < 0.01 ? 'hidden' : 'visible'));
  return (
    <motion.div className={`flow-card${centre ? ' on' : ''}`} aria-hidden={!centre}
      style={{ width: W, marginLeft: -W / 2, x, rotateY, scale, scaleX, opacity, zIndex, visibility }}
      onClick={centre ? undefined : () => onPick(Math.round(place(Math.round(at.get()))))}>
      <FlowPanel game={game} live={centre} onPlay={onPlay} words={words} />
      <Squircle as={motion.div} radius={14} className="flow-dim" style={{ opacity: dim }} />
    </motion.div>
  );
});

export default function Explore({ data, category }) {
  const signedIn = useStore((s) => !!s.user);
  const still = useRoute().page === 'play';
  const trending = useTrending(data, still);
  const [stats, ready] = useExploreStats();
  // (laid out once the week's numbers are in, so the rows don't jump about; and kept
  // as they are while a game is open over the page, for its card to shrink back into)
  const planned = useRef(null);
  if (ready && (!planned.current || (!still && planned.current.stats !== stats)))
    planned.current = { stats, rows: planExplore(data, stats) };
  const planRows = planned.current?.rows;
  const rows = useMemo(() => planRows?.filter((r) => !(r.key === 'holiday' && christmasRun())), [planRows]);
  const fresh = useMemo(() => newest(data), [data]);
  // through Christmas, the holiday games get a row of their own up top (and the
  // Holiday genre row steps aside till then)
  const xmas = useMemo(() => (christmasRun() ? holidayGames(data) : []), [data]);
  // (Trending moves every minute, so the rows under it are trimmed again when it does)
  const shown = useMemo(() => apart([
    ...(xmas.length >= 4 ? [{ key: 'xmas', title: 'Holiday', games: xmas, seeAll: '/explore/holiday', fixed: true }] : []),
    { key: 'trending', title: 'Trending', games: trending, fixed: true },
    // New sits two rows under Trending (new games are often trending too, and this way
    // they can be in both), and only when there are plenty of them left once the row
    // just above has taken its own
    ...(rows || []).slice(0, 2),
    ...(ready ? [{ key: 'new', title: 'New', games: fresh, seeAll: '/explore/new', least: NEW_ENOUGH }] : []),
    ...(rows || []).slice(2),
    ...(ready ? [{ key: 'all', title: 'All Games', games: data.games, seeAll: '/explore/all' }] : []),
  ]), [xmas, trending, fresh, rows, ready, data]);
  if (category) return <Genre data={data} category={category} fresh={fresh} stats={stats} ready={ready} />;

  return (
    <div className="page-inner has-hero">
      <Hero data={data} />
      <header className="hero-head">
        <h1 className="hero-title">Explore</h1>
      </header>
      <Featured data={data} />
      {/* (signed out, Explore is the home page, so your own emulated games show here) */}
      {!signedIn && <MyEmulations data={data} />}
      {shown.map((r) => <Row key={r.key} title={r.title} games={r.games} seeAll={r.seeAll} />)}
    </div>
  );
}
