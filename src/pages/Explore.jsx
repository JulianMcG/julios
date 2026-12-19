import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react';
import { getState, useStore } from '../store.js';
import { PlayIcon, ArrowLeft01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { Grid, PlayerContext, Row, Thumb } from '../components/GameCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { dailyPicks, inCategory, label } from '../data.js';
import { navigate, useRoute } from '../router.js';
import { useTrending } from '../trending.js';
import { apart, planExplore, useExploreStats } from '../explore.js';
import Hero from '../components/Hero.jsx';
import MyEmulations from '../components/MyEmulations.jsx';
import { useWelcoming } from '../components/Welcome.jsx';

// Today's five picks: one big card in the middle, its neighbours turned away at
// the sides, on an endless loop. Click a neighbour or wait and the row glides
// along. Scroll or drag it sideways and the cards straighten into a flat strip,
// all of them in full, then curl back once it comes to rest.
const FLOW_SPRING = { type: 'spring', stiffness: 170, damping: 26, mass: 0.9 };
const OPEN = { type: 'spring', stiffness: 190, damping: 27 };     // straightening out
const CURL = { type: 'spring', stiffness: 120, damping: 21 };     // and curling back
const FLOW_GAP = 16;
// a card turning to its words: everything on the one curve, so it moves as one
const TURN = { duration: 0.55, ease: [0.32, 0.72, 0, 1] };
const OUT = { duration: 0.14, ease: 'easeOut' };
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

// Short muted gameplay loops for the Featured cards, recorded by
// scripts/clips/record.mjs (public/clips/manifest.json: slug -> clip and poster).
let clipList = null;
function useClips() {
  const [clips, setClips] = useState(() => clipList || {});
  useEffect(() => {
    if (clipList) return undefined;
    let live = true;
    fetch('/clips/manifest.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : { clips: {} }))
      .then((m) => { clipList = m.clips || {}; if (live) setClips(clipList); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  return clips;
}

function Featured({ data }) {
  const { openGame } = useContext(PlayerContext);
  const picks = useMemo(() => dailyPicks(data, 5), [data]);
  const clips = useClips();
  const calm = useStore((s) => s.calm) || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [i, setI] = useState(0);             // the card in the middle (a place in `cards`)
  const [hold, setHold] = useState(false);
  const [moving, setMoving] = useState(false);   // being scrolled or dragged
  const [reading, setReading] = useState(false);  // a card's turned to its words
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

  useMotionValueEvent(at, 'change', (v) => { if (!gliding.current) setI(mod(Math.round(v), n)); });
  useEffect(() => () => clearTimeout(idle.current), []);

  const glide = (to, spring = FLOW_SPRING) => {
    goal.current = to;
    gliding.current = true;
    setI(mod(to, n));
    animate(at, to, spring);
  };
  const open = () => {
    clearTimeout(idle.current);
    gliding.current = false;
    setMoving(true);
    if (!getState().calm) animate(flat, 1, OPEN);
  };
  const settle = (to = Math.round(goal.current), spring) => {
    clearTimeout(idle.current);
    glide(to, spring);
    setMoving(false);
    animate(flat, 0, CURL);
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
      animate(at, goal.current, { type: 'spring', stiffness: 900, damping: 60 });   // (just enough to smooth out the steps)
      idle.current = setTimeout(() => settle(), 170);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [n, flatStep]); // eslint-disable-line react-hooks/exhaustive-deps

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
            centre={k === i} clip={clips[g.slug]} still={away || hi || calm} onTurn={setReading} onPick={(by) => { const to = Math.round(at.get()) + by; settle(to); }}
            onPlay={(el) => openGame(g.slug, el?.getBoundingClientRect())} />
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
              {k === here && <span className="dot-fill" style={{ animationPlayState: hold || moving || away || reading || hi ? 'paused' : 'running' }} onAnimationEnd={() => { if (n > 1) glide(Math.round(goal.current) + 1); }} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

// One card, placed by how far it is from the middle of the row (…, -1 left, 1
// right, …) and by how straightened out the row is.
function FlowCard({ game, k, n, at, flat, W, flatStep, centre, clip, still, onPick, onPlay, onTurn }) {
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
      style={{ width: W, marginLeft: -W / 2, x, rotateY, scale, scaleX, opacity, zIndex, visibility, '--words': words }}
      onClick={centre ? undefined : () => onPick(Math.round(place(Math.round(at.get()))))}>
      <FlowPanel game={game} clip={clip} live={centre} still={still} onPlay={onPlay} onTurn={onTurn} />
      <Squircle as={motion.div} radius={14} className="flow-dim" style={{ opacity: dim }} />
    </motion.div>
  );
}

// The game's picture fills the card: its banner, or its icon blown up. Along the bottom, on a fade of its own colour:
// its name and a line about it, with Play across from them. More opens it up: the
// picture blurs where it is, the name rises to the top and the whole description
// comes up under it.
function FlowPanel({ game: g, clip, onPlay, live, still, onTurn }) {
  // its gameplay loop plays only on the middle card, while it can be seen (and never
  // for people who asked for less motion: they get its first frame, standing still)
  const film = useRef(null);
  const [rolling, setRolling] = useState(false);
  useEffect(() => {
    const v = film.current;
    if (!v) return;
    if (live && !still) v.play().catch(() => {});
    else v.pause();
  }, [live, still, clip]);
  const panel = useRef(null);
  const [more, setMore] = useState(false);      // the whole description, opened up
  useEffect(() => { if (!live) setMore(false); }, [live]);
  useEffect(() => { if (live) onTurn(more); }, [live, more]); // eslint-disable-line react-hooks/exhaustive-deps
  // (the row holds still while it's being read)
  // (the words start under the name, however many lines it takes)
  const title = useRef(null);
  useLayoutEffect(() => {
    const h = title.current, el = panel.current;
    if (!more || !h || !el) return undefined;
    const fit = () => el.style.setProperty('--top-room', `${h.offsetTop + h.offsetHeight + 30}px`);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(h);
    return () => { ro.disconnect(); el.style.removeProperty('--top-room'); };
  }, [more]);
  const [c0, c1] = g.color || ['#25262d', '#1a1a20'];
  return (
    <Squircle ref={panel} radius={14} className={`flow-panel${more ? ' more' : ''}${g.banner ? ' wide' : ''}`} border="#ffffff" borderOpacity={0.1}
      style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c0} 100%)`, '--tint': c0 }}>
      {/* its banner if it has one, or else its icon, blown up */}
      <img src={clip?.poster || g.banner || g.icon} alt="" className={`flow-bg${clip ? '' : ' drift'}`} decoding="async" draggable={false} />
      {clip && (
        <video ref={film} className={`flow-bg flow-film${rolling ? ' on' : ''}`} src={clip.clip} poster={clip.poster} muted loop playsInline
          preload={live ? 'auto' : 'metadata'} aria-hidden="true" onPlaying={() => setRolling(true)} />
      )}
      <img src={clip?.poster || g.banner || g.icon} alt="" className="flow-blur" decoding="async" draggable={false} aria-hidden="true" />
      <div className="flow-shade" />
      <div className="flow-deep" />
      <div className="flow-kicker lbl">Featured today</div>
      {clip && <span className="flow-icon" aria-hidden="true"><Thumb game={g} size={44} /></span>}
      <div className="flow-copy">
        <div className="flow-words">
          <motion.h2 ref={title} className="flow-title" layout="position" layoutDependency={more} transition={TURN}>{g.name}</motion.h2>
          {/* the two lines step aside first, then the whole of it rises into place (and back) */}
          {g.description && (
            <AnimatePresence initial={false}>
              {more
                // (the words ride up with the name, on the same curve, and fade in through the
                // soft edge under it; the box itself stays put, so that edge doesn't move)
                ? <motion.div key="all" className="flow-all" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.35, ease: 'easeOut', delay: 0.1 } }} exit={{ opacity: 0, transition: OUT }}>
                    <motion.p initial={{ y: 44 }} animate={{ y: 0, transition: TURN }}>{g.description}</motion.p>
                  </motion.div>
                : <motion.div key="some" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.3, delay: 0.3 } }} exit={{ opacity: 0, y: -8, transition: { duration: 0.16, ease: 'easeOut' } }}><Desc text={g.description} live={live} onMore={() => setMore(true)} /></motion.div>}
            </AnimatePresence>
          )}
        </div>
        <Squircle as={motion.button} layout="position" layoutDependency={more} transition={TURN} radius={10} className="btn-play" tabIndex={live ? 0 : -1}
          onClick={(e) => { e.stopPropagation(); onPlay(panel.current); }}>
          <Icon icon={PlayIcon} size={16} stroke={0} fill="currentColor" /> <span className="lbl">Play</span>
        </Squircle>
        <AnimatePresence>
          {/* (over the name, which runs underneath it) */}
          {more && (
            <motion.button key="x" type="button" className="flow-x" aria-label="Close" title="Close" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1, transition: { ...TURN, delay: 0.2 } }} exit={{ opacity: 0, transition: OUT }}
              onClick={(e) => { e.stopPropagation(); setMore(false); }}><Icon icon={Cancel01Icon} size={17} /></motion.button>
          )}
        </AnimatePresence>
      </div>
    </Squircle>
  );
}

// Two lines of it; if there's more, the last line fades out into a More button.
function Desc({ text, live, onMore }) {
  const words = useRef(null);
  const [[line, full], setSize] = useState([0, 0]);
  useLayoutEffect(() => {
    const el = words.current;
    const look = () => setSize([parseFloat(getComputedStyle(el).lineHeight), el.scrollHeight]);
    look();
    const ro = new ResizeObserver(look);
    ro.observe(el);
    document.fonts?.ready.then(look);
    return () => ro.disconnect();
  }, [text]);
  const long = line > 0 && full > line * 2 + 2;
  return (
    <div className={`flow-desc${long ? ' long' : ''}`} style={{ '--line': `${line}px` }}>
      <div className="flow-desc-box"><p ref={words}>{text}</p></div>
      {long && <button type="button" className="flow-more" tabIndex={live ? 0 : -1} onClick={(e) => { e.stopPropagation(); onMore(); }}><span className="lbl">More</span></button>}
    </div>
  );
}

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
  const rows = planned.current?.rows;
  // (Trending moves every minute, so the rows under it are trimmed again when it does)
  const shown = useMemo(() => apart([
    { key: 'trending', title: 'Trending', games: trending, fixed: true },
    ...(rows || []),
    ...(ready ? [{ key: 'all', title: 'All Games', games: data.games, seeAll: '/explore/all' }] : []),
  ]), [trending, rows, ready, data]);
  if (category) {
    const games = category === 'all' ? data.games : inCategory(data, category);
    return (
      <div className="page-inner">
        <button type="button" className="back-link" onClick={() => navigate('/explore')}>
          <Icon icon={ArrowLeft01Icon} size={18} /> <span className="lbl">Explore</span>
        </button>
        <h1 className="page-title">{category === 'all' ? 'All Games' : label(category)}</h1>
        <p className="muted">{games.length} games</p>
        <Grid games={games} />
      </div>
    );
  }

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
