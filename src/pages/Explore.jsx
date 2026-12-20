import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react';
import { getState, useStore } from '../store.js';
import { PlayIcon, ArrowLeft01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { Grid, PlayerContext, Row, Thumb } from '../components/GameCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { dailyPicks, inCategory, label } from '../data.js';
import { navigate, useRoute } from '../router.js';
import { useTrending } from '../trending.js';
import { apart, planExplore, useExploreStats } from '../explore.js';
import { newest } from '../fresh.js';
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

// ---- Card concepts (preview only: featured-concepts branch) -----------------------
// A switcher at the bottom of the page flips the Featured cards between the current
// design and a few new ones, and between today's picks and games with banners.
// ?concept=a|b|c|d|now and ?games=banners|today pick them from the address too.
const CONCEPTS = [
  { id: 'now', name: 'Current' },
  { id: 'a', name: 'Corner' },
  { id: 'c', name: 'Stack' },
  { id: 's1', name: 'Stack 2' },
  { id: 's3', name: 'Stack 3' },
  { id: 's2', name: 'Mix 1' },
  { id: 's4', name: 'Mix 2' },
  { id: 's5', name: 'Mix 3' },
  { id: 's6', name: 'Mix 4' },
];
const BANNER_SET = ['untitled-goose-game', 'slime-rancher', 'minecraft', '10-minutes-till-dawn', 'bad-parenting', 'tattletail', 'santa-tracker'];
const conceptStore = (() => {
  const q = new URLSearchParams(window.location.search);
  let st = {
    concept: q.get('concept') || 's5',
    games: q.get('games') || localStorage.getItem('concept-games') || 'banners',
  };
  const subs = new Set();
  return {
    get: () => st,
    sub: (f) => { subs.add(f); return () => subs.delete(f); },
    set: (patch) => {
      st = { ...st, ...patch };
      localStorage.setItem('concept', st.concept);
      localStorage.setItem('concept-games', st.games);
      const u = new URL(window.location.href);
      u.searchParams.set('concept', st.concept);
      u.searchParams.set('games', st.games);
      window.history.replaceState(window.history.state, '', u);
      subs.forEach((f) => f());
    },
  };
})();
const useConcept = () => useSyncExternalStore(conceptStore.sub, conceptStore.get);

function ConceptSwitch() {
  const { concept, games } = useConcept();
  return createPortal(
    <div className="cs-bar" role="toolbar" aria-label="Featured card concepts">
      <div className="cs-group">
        {CONCEPTS.map((c) => (
          <button key={c.id} type="button" className={`cs-btn${concept === c.id ? ' on' : ''}`} onClick={() => conceptStore.set({ concept: c.id })}>{c.name}</button>
        ))}
      </div>
      <div className="cs-group">
        <button type="button" className={`cs-btn${games === 'banners' ? ' on' : ''}`} onClick={() => conceptStore.set({ games: 'banners' })}>Banner games</button>
        <button type="button" className={`cs-btn${games === 'today' ? ' on' : ''}`} onClick={() => conceptStore.set({ games: 'today' })}>Today's picks</button>
      </div>
    </div>,
    document.body,
  );
}

// the first sentence or two, without the stray source links some descriptions carry
function shortDesc(text = '') {
  const clean = text.replace(/\s*\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  const parts = clean.match(/[^.!?]+[.!?]+(\s|$)/g) || [clean];
  let out = parts[0].trim();
  if (out.length < 60 && parts[1]) out += ` ${parts[1].trim()}`;
  return out;
}

// progressive blur: three blur layers, each stronger one covering less, plus one
// soft-light layer. Only the selected card has them at all (the side cards draw
// nothing extra); they fade in as it arrives and out as it leaves.
function ProgressiveBlur({ live }) {
  const [state, setState] = useState(live ? 'in' : 'off');
  useEffect(() => {
    if (live) { setState('in'); return undefined; }
    if (state === 'off') return undefined;
    setState('out');
    const t = setTimeout(() => setState('off'), 400);
    return () => clearTimeout(t);
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  if (state === 'off') return null;
  return (
    <div className={`pblur ${state}`} aria-hidden="true">
      <i /><i /><i /><s /><b />
    </div>
  );
}

// How bright and how busy a banner is behind the words (the bottom-left two thirds),
// measured once per picture on a tiny canvas. The card sets its fade from it: stronger
// over pale or busy pictures, lighter over dark, calm ones.
const tones = new Map();
function bannerTone(src) {
  if (!tones.has(src)) {
    tones.set(src, new Promise((done) => {
      const img = new Image();
      img.onload = () => {
        try {
          const w = 48, h = 27, c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, w, h);
          const top = Math.round(h * 0.4);
          const px = ctx.getImageData(0, top, Math.round(w * 0.72), h - top).data;
          let sum = 0, sq = 0, n = 0;
          for (let i = 0; i < px.length; i += 4) {
            const l = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
            sum += l; sq += l * l; n++;
          }
          const mean = sum / n, busy = Math.sqrt(Math.max(0, sq / n - mean * mean));
          done({ mean, busy });
        } catch { done(null); }
      };
      img.onerror = () => done(null);
      img.src = src;
    }));
  }
  return tones.get(src);
}
const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function useFade(src) {
  const [tone, setTone] = useState(null);
  useEffect(() => { let on = true; bannerTone(src).then((t) => { if (on) setTone(t); }); return () => { on = false; }; }, [src]);
  if (!tone) return { '--fade': 0.7, '--shade': 0.12 };
  return {
    '--fade': clampTo(0.35 + 1.1 * (tone.mean - 0.2) + 0.9 * tone.busy, 0.35, 1),
    '--shade': clampTo(1.6 * (tone.mean - 0.3) + 0.7 * tone.busy, 0.08, 0.62),
  };
}

function ConceptPanel({ game: g, concept, onPlay, live }) {
  const panel = useRef(null);
  const [c0, c1] = g.color || ['#25262d', '#1a1a20'];
  const fade = useFade(g.banner || g.icon);
  const desc = g.description ? shortDesc(g.description) : '';
  const genres = (g.categories || []).filter((c) => c !== 'trending').slice(0, 2).map(label).join(' · ');
  const play = () => (
    <Squircle as="button" radius={10} className="btn-play cc-play" tabIndex={live ? 0 : -1}
      onClick={(e) => { e.stopPropagation(); onPlay(panel.current); }}>
      <Icon icon={PlayIcon} size={16} stroke={0} fill="currentColor" /> <span className="lbl">Play</span>
    </Squircle>
  );
  const kicker = <div className="cc-kicker lbl">Featured today</div>;
  let body;
  if (concept === 'a') {
    // Corner (first round): everything in one compact corner
    body = (<>{kicker}{desc && <p className="cc-desc">{desc}</p>}
      <div className="cc-row"><Thumb game={g} size={48} /><h2 className="cc-title">{g.name}</h2>{play()}</div></>);
  } else if (concept === 'c') {
    // Stack (first round), without the glass label and with genres moved off the Play row
    body = (<>{kicker}<Thumb game={g} size={60} /><h2 className="cc-title">{g.name}</h2>{desc && <p className="cc-desc">{desc}</p>}<div className="cc-row">{play()}</div></>);
  } else if (concept === 's1') {
    // Stack 2: a big icon, then the label, name, words and Play on their own
    body = (<><Thumb game={g} size={84} />{kicker}<h2 className="cc-title">{g.name}</h2>{desc && <p className="cc-desc">{desc}</p>}{play()}</>);
  } else if (concept === 's2') {
    // Mix 1: compact like Corner: big icon beside the name (genres under it), words, Play
    body = (<>{kicker}
      <div className="cc-row cc-head"><Thumb game={g} size={72} /><div className="cc-names"><h2 className="cc-title">{g.name}</h2>{genres && <div className="cc-genres">{genres}</div>}</div></div>
      {desc && <p className="cc-desc">{desc}</p>}{play()}</>);
  } else if (concept === 's3') {
    // Stack 3: the label and genres share one quiet line over the name; no separate label
    body = (<><Thumb game={g} size={80} />
      <div className="cc-kicker lbl">Featured today{genres && <span className="cc-dot"> · {genres}</span>}</div>
      <h2 className="cc-title">{g.name}</h2>{desc && <p className="cc-desc">{desc}</p>}{play()}</>);
  } else if (concept === 's5') {
    // Mix 3: Corner's row with a bigger icon and the genres under the name, words above
    body = (<>{kicker}{desc && <p className="cc-desc">{desc}</p>}
      <div className="cc-row"><Thumb game={g} size={64} /><div className="cc-names"><h2 className="cc-title">{g.name}</h2>{genres && <div className="cc-genres">{genres}</div>}</div>{play()}</div></>);
  } else if (concept === 's6') {
    // Mix 4: Corner's row first (bigger icon, name, Play), the words under it
    body = (<>{kicker}
      <div className="cc-row cc-head"><Thumb game={g} size={64} /><h2 className="cc-title">{g.name}</h2>{play()}</div>
      {desc && <p className="cc-desc cc-after">{desc}</p>}</>);
  } else {
    // Mix 2: Corner's single row, scaled up: icon, name over its words, Play
    body = (<>{kicker}
      <div className="cc-row cc-head"><Thumb game={g} size={76} /><div className="cc-names"><h2 className="cc-title">{g.name}</h2>{desc && <p className="cc-desc">{desc}</p>}</div></div>
      {play()}</>);
  }
  return (
    <Squircle ref={panel} radius={14} className={`flow-panel cc cc-${concept}${g.banner ? ' wide' : ''}${live ? ' live' : ''}`} border="#ffffff" borderOpacity={0.1}
      style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c0} 100%)`, ...fade }}>
      <img src={g.banner || g.icon} alt="" className="flow-bg" decoding="async" draggable={false} />
      <ProgressiveBlur live={live} />
      <div className="cc-copy">{body}</div>
    </Squircle>
  );
}

function Featured({ data }) {
  const { openGame } = useContext(PlayerContext);
  const { concept, games: pickFrom } = useConcept();
  const picks = useMemo(() => (pickFrom === 'banners'
    ? BANNER_SET.map((s) => data.games.find((g) => g.slug === s)).filter(Boolean).slice(0, 5)
    : dailyPicks(data, 5)), [data, pickFrom]);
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
            centre={k === i} concept={concept} onTurn={setReading} onPick={(by) => { const to = Math.round(at.get()) + by; settle(to); }}
            onPlay={(el) => openGame(g.slug, el?.getBoundingClientRect())} />
        ))}
      </motion.div>
      <ConceptSwitch />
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
function FlowCard({ game, k, n, at, flat, W, flatStep, centre, concept, onPick, onPlay, onTurn }) {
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
      {concept && concept !== 'now'
        ? <ConceptPanel game={game} concept={concept} live={centre} onPlay={onPlay} />
        : <FlowPanel game={game} live={centre} onPlay={onPlay} onTurn={onTurn} />}
      <Squircle as={motion.div} radius={14} className="flow-dim" style={{ opacity: dim }} />
    </motion.div>
  );
}

// The game's picture fills the card: its banner, or its icon blown up. Along the bottom, on a fade of its own colour:
// its name and a line about it, with Play across from them. More opens it up: the
// picture blurs where it is, the name rises to the top and the whole description
// comes up under it.
function FlowPanel({ game: g, onPlay, live, onTurn }) {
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
      <img src={g.banner || g.icon} alt="" className="flow-bg" decoding="async" draggable={false} />
      <img src={g.banner || g.icon} alt="" className="flow-blur" decoding="async" draggable={false} aria-hidden="true" />
      <div className="flow-shade" />
      <div className="flow-deep" />
      <div className="flow-kicker lbl">Featured today</div>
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
  const fresh = useMemo(() => newest(data), [data]);
  // (Trending moves every minute, so the rows under it are trimmed again when it does)
  const shown = useMemo(() => apart([
    { key: 'trending', title: 'Trending', games: trending, fixed: true },
    // (just under Trending: only shows with 4 or more new games left once Trending's are taken out)
    { key: 'new', title: 'New', games: fresh, seeAll: '/explore/new', least: 4 },
    ...(rows || []),
    ...(ready ? [{ key: 'all', title: 'All Games', games: data.games, seeAll: '/explore/all' }] : []),
  ]), [trending, fresh, rows, ready, data]);
  if (category) {
    const games = category === 'all' ? data.games : category === 'new' ? fresh : inCategory(data, category);
    const title = { all: 'All Games', new: 'New' }[category] || label(category);
    return (
      <div className="page-inner">
        <button type="button" className="back-link" onClick={() => navigate('/explore')}>
          <Icon icon={ArrowLeft01Icon} size={18} /> <span className="lbl">Explore</span>
        </button>
        <h1 className="page-title">{title}</h1>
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
