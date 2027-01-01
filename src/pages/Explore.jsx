import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react';
import { useStore } from '../store.js';
import { useLight } from '../theme.js';
import { PlayIcon, ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { Grid, PlayerContext, Row, Thumb } from '../components/GameCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { christmasRun, dailyPicks, holidayGames, inCategory, label } from '../data.js';
import { navigate, useRoute } from '../router.js';
import { useTrending } from '../trending.js';
import { apart, planExplore, useExploreStats } from '../explore.js';
import { NEW_ENOUGH, accentInk, newest, tabColors } from '../fresh.js';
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
  // the game grows out of the whole card, its icon gliding from the card's own icon and
  // the card's picture filling the frame as it fades (see Player.jsx)
  const play = useCallback((slug, el) => {
    const pic = el?.querySelector('.flow-bg');
    latest.current.openGame(slug, el?.getBoundingClientRect(), {
      icon: el?.querySelector('[data-thumb]')?.getBoundingClientRect() || null,
      radius: 14,
      art: pic ? { src: pic.currentSrc || pic.src, wide: el.classList.contains('wide') } : null,
    });
  }, []);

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

// The game's picture fills the card: its banner, or its icon blown up. In the bottom-left
// corner: "Featured today", a line about it, then its icon, its name with its genres
// under it, and Play. Behind the words, only on the selected card, a light progressive
// fade rises from the corner, its strength from the picture itself.
const FlowPanel = memo(function FlowPanel({ game: g, onPlay, live, words }) {
  const panel = useRef(null);
  const [c0, c1] = g.color || ['#25262d', '#1a1a20'];
  const { dark, ...fade } = useFade(g.banner || g.icon, g.color);
  // the game icons' hairline: 10% white on dark, 5% black on light (as --icon-stroke)
  const light = useLight();
  const desc = g.description ? shortDesc(g.description) : '';
  const genres = (g.categories || []).filter((c) => c !== 'trending').slice(0, 2).map(label).join(' · ');
  return (
    <Squircle ref={panel} radius={14} className={`flow-panel fc${g.banner ? ' wide' : ''}${dark ? ' dark' : ''}`} border={light ? "#000000" : "#ffffff"} borderOpacity={light ? 0.05 : 0.1}
      style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c0} 100%)`, ...fade }}>
      <img src={g.banner || g.icon} alt="" className="flow-bg" decoding="async" draggable={false} />
      <div className="fc-fade" aria-hidden="true" />
      {/* (the words fade on their own layer as the card moves aside: an opacity straight on
          it, not a CSS variable, which made the whole card restyle on every frame) */}
      <motion.div className="fc-copy" style={{ opacity: words }}>
        <div className="fc-kicker lbl">Featured today</div>
        {desc && <p className="fc-desc">{desc}</p>}
        <div className={`fc-row${genres ? "" : " solo"}`}>
          <Thumb game={g} size={window.innerWidth <= 760 ? 52 : 64} />
          <div className="fc-names">
            <h2 className="fc-title">{g.name}</h2>
            {genres && <div className="fc-genres">{genres}</div>}
          </div>
          <Squircle as="button" radius={20} className="btn-play fc-play" tabIndex={live ? 0 : -1}
            onClick={(e) => { e.stopPropagation(); onPlay(g.slug, panel.current); }}>
            <Icon icon={PlayIcon} size={16} stroke={0} fill="currentColor" /> <span className="lbl">Play</span>
          </Squircle>
        </div>
      </motion.div>
    </Squircle>
  );
});

// the first sentence or two, without the stray source links some descriptions carry
function shortDesc(text = '') {
  const clean = text.replace(/\s*\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  const parts = clean.match(/.+?[.!?]+(?=\s|$)/g) || [clean];
  let out = parts[0].trim();
  if (out.length < 60 && parts[1]) out += ` ${parts[1].trim()}`;
  return out;
}

// How bright and how busy a picture is behind the words (its bottom-left two thirds),
// measured once per picture on a tiny canvas. The card sets its fade from it: stronger
// over pale or busy pictures, lighter over dark, calm ones.
const tones = new Map();
function pictureTone(src) {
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
          // brightness and spread, and the picture's own colour there: its main hue (the
          // strongest band of hues, weighted by how colourful each pixel is, so grey and
          // near-white pixels count for little)
          let sum = 0, sq = 0, n = 0, cw = 0, dim = 0; const lums = [];
          const bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);   // weight, cos, sin, saturation
          for (let i = 0; i < px.length; i += 4) {
            const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
            const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            sum += l; sq += l * l; n++; if (l < 0.22) dim++; lums.push(l);
            const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min;
            if (c < 0.04) continue;
            let h = max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
            h = (h * 60 + 360) % 360;
            const bin = bins[Math.floor(h / 15) % 24], rad = (h * Math.PI) / 180;
            bin[0] += c; bin[1] += Math.cos(rad) * c; bin[2] += Math.sin(rad) * c; bin[3] += (c / (1 - Math.abs(max + min - 1))) * c;
            cw += c;
          }
          const mean = sum / n, busy = Math.sqrt(Math.max(0, sq / n - mean * mean));
          let hue = null, sat = 0;
          if (cw) {
            const near = (k) => [-1, 0, 1].map((j) => bins[(k + j + 24) % 24]);
            let best = 0, top = -1;
            for (let k = 0; k < 24; k++) { const w = near(k).reduce((t, x) => t + x[0], 0); if (w > top) { top = w; best = k; } }
            const sel = near(best);
            hue = ((Math.atan2(sel.reduce((t, x) => t + x[2], 0), sel.reduce((t, x) => t + x[1], 0)) * 180) / Math.PI + 360) % 360;
            // (how colourful the picture is there overall: a mostly grey one stays nearly grey)
            sat = (sel.reduce((t, x) => t + x[3], 0) / top) * Math.min(1, cw / n / 0.12);
          }
          lums.sort((a, b) => a - b);
          const pct = (q) => lums[Math.min(n - 1, Math.floor(q * n))];
          // (lo, hi: the darkest and brightest spots behind the words, which are what the words
          // have to stand out against, more than the average)
          done({ mean, busy, hue, sat, dim: dim / n, lo: pct(0.1), hi: pct(0.9) });   // (dim: the share of the corner that is near-dark)
        } catch { done(null); }
      };
      img.onerror = () => done(null);
      img.src = src;
    }));
  }
  return tones.get(src);
}
const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// The fade's colour from the game's icon colours, deepened and given a little more colour,
// so that multiplied over the picture it tints and deepens it instead of greying it. Used
// until the banner itself has been measured.
function deepAccent(colors = []) {
  const hsl = colors.map((hex) => {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s];
  }).filter(([h, s]) => !Number.isNaN(h) && !Number.isNaN(s));
  if (!hsl.length) return [228, 0.3, 0.22];
  const [h, s] = hsl.sort((a, b) => b[1] - a[1])[0];   // the more colourful of the two
  return [Math.round(h), s < 0.06 ? s : clampTo(s * 1.5, 0.35, 0.7), 0.26];
}
// a colour in #rrggbb from hue, saturation and lightness (0-360, 0-1, 0-1)
function hslHex(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return `#${[0, 8, 4].map((n) => Math.round(f(n) * 255).toString(16).padStart(2, '0')).join('')}`;
}
// part way from one colour to another (to calm the dark-mode fade toward near-black)
const mixHex = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const withAlpha = (hex, a) => `${hex}${Math.round(clampTo(a, 0, 1) * 255).toString(16).padStart(2, '0')}`;

// The fade's colours, like the New / Updated / Beta labels: in dark mode the picture's
// own colour deepened (multiplied in, so it tints instead of greying) with white words;
// in light mode a pale wash of that colour with the words in a dark shade of it, unless the
// picture is really dark, where the dark look stays.
function useFade(src, colors) {
  const [tone, setTone] = useState(null);
  useEffect(() => { let on = true; pictureTone(src).then((t) => { if (on) setTone(t); }); return () => { on = false; }; }, [src]);
  // the accent comes from the banner itself, behind the words (the icon's colours only until
  // the banner has been measured)
  const [h, s] = tone && tone.hue != null
    ? [Math.round(tone.hue), tone.sat < 0.03 ? tone.sat : clampTo(tone.sat * 1.5, 0.35, 0.7)]
    : deepAccent(colors);
  const base = hslHex(h, s, 0.5), c = tabColors(base);
  const deep = c['--fresh-deep'], paleTone = c['--fresh-light'], ink = accentInk(base), play = c['--fresh-light-word'];
  const calm = mixHex(deep, '#121317', 0.45);   // (dark mode: the accent, toned down)
  // How much fade the words need. Dark mode (white words): more over a paler or busier
  // picture, and over a pale one it also holds strong further out, across all the words.
  // Light mode (dark words): enough that the darkest spots behind the words come up to a
  // light enough level, a little more for a busy picture, held out further the more it needs.
  const mean = tone ? tone.mean : 0.5, busy = tone ? tone.busy : 0.15, lo = tone ? tone.lo : 0.3;
  const pale = clampTo((mean - 0.35) / 0.35, 0, 1);
  const fade = tone ? clampTo(0.5 + 0.6 * (mean - 0.2) + 0.5 * busy, 0.5, 0.86) : 0.66;
  const wash = clampTo((0.78 - lo) / Math.max(0.05, 0.92 - lo) + 0.2 * busy, 0.45, 0.88);
  const reachD = `${Math.round(50 + 20 * pale)}%`, reachL = `${Math.round(50 + (18 * (wash - 0.45)) / 0.43)}%`;
  return {
    '--tint-0': withAlpha(calm, fade), '--tint-1': withAlpha(calm, fade * (0.72 + 0.2 * pale)), '--reach-d': reachD,
    '--wash-0': withAlpha(paleTone, wash), '--wash-1': withAlpha(paleTone, wash * 0.85), '--reach-l': reachL,
    '--fc-ink': ink, '--fc-ink-2': withAlpha(ink, 0.88), '--fc-play': play,
    // a really dark picture keeps the dark fade and white words in light mode too
    dark: !!tone && (tone.mean < 0.3 || tone.dim > 0.45),
  };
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
