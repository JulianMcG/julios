import { createContext, memo, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { generatePath } from '@lisse/core';
import { Icon, Squircle } from './ui.jsx';
import { navigate } from '../router.js';
import { label } from '../data.js';
import { useLight } from '../theme.js';
import { freshness, tabColors } from '../fresh.js';

// openGame(slug, fromRect) – provided by App, starts the iOS-style open animation.
export const PlayerContext = createContext({ openGame: () => {} });

// A game's icon. Icons with see-through parts sit on a blurred, faded copy of
// themselves instead of a flat background. One that hasn't loaded yet shows its
// colours first (a still picture: there can be hundreds waiting off screen).
const seen = new Set();     // icons that have already loaded this visit
export function IconImg({ game, lazy }) {
  const img = useRef(null);
  const [look, setLook] = useState(() => (seen.has(game.icon) ? '' : 'arriving'));
  const here = () => { seen.add(game.icon); setLook((l) => (l === 'arriving' ? 'arrived' : l)); };
  // one the browser already had doesn't need an entrance
  useLayoutEffect(() => { if (img.current.complete && img.current.naturalWidth) { seen.add(game.icon); setLook(''); } }, [game.icon]);
  const [a, b] = game.color || [];
  return (
    <>
      {look && <span className={`icon-wait ${look}`} aria-hidden="true" style={a ? { background: `linear-gradient(135deg, ${b || a}, ${a})` } : null} />}
      {game.clear && <img src={game.icon} alt="" aria-hidden="true" className="icon-backing" loading={lazy ? 'lazy' : undefined} draggable={false} />}
      <img src={game.icon} alt="" ref={img} className={`icon-img ${look}`} onLoad={here} onError={() => setLook('')} loading={lazy ? 'lazy' : undefined} draggable={false} />
    </>
  );
}

// Every game icon's corners come from here, and it has the same 10% stroke (see
// CLAUDE.md; its colour is --icon-stroke: 10% white on dark, 5% black on light): 12px on a 150px icon, and a touch rounder for its size as it shrinks.
export const iconRadius = (size) => 12 * (size / 150) ** 0.7;

// New or Updated, in a tab cut into the icon's top-left corner, in the icon's own
// colours. It sits inside the icon, so the icon's corner shapes it and the stroke and
// glare pass over it. Its bottom-right corner and the curves where it meets the
// icon's edges are 10px Lisse squircle curves.
const TAB_CURVE = 10, SMOOTH = 0.6;
const fillet = (() => {
  const b = Math.ceil(TAB_CURVE * (1 + SMOOTH)) + 1;
  // a square of the tab's colour with the corner of a big squircle taken out of it
  return { b, d: `M0 0H${b}V${b}H0Z ${generatePath(b * 4, b * 4, { radius: TAB_CURVE, smoothing: SMOOTH })}` };
})();
function Fillet({ side }) {
  return (
    <svg className={`fresh-fillet ${side}`} width={fillet.b} height={fillet.b} viewBox={`0 0 ${fillet.b} ${fillet.b}`} aria-hidden="true">
      <path fillRule="evenodd" d={fillet.d} />
    </svg>
  );
}
const WORD = { new: 'New', updated: 'Updated' };
function FreshTab({ game, kind }) {
  return (
    <span className="fresh" style={tabColors(game.color?.[0])}>
      <Squircle as="span" radius={{ topLeft: 0, topRight: 0, bottomRight: TAB_CURVE, bottomLeft: 0 }} smoothing={SMOOTH} className="fresh-tab">
        <span className="fresh-word">{WORD[kind]}</span>
      </Squircle>
      <Fillet side="right" />
      <Fillet side="below" />
    </span>
  );
}

export function Thumb({ game, size, tag }) {
  const radius = size ? iconRadius(size) : 12;
  return (
    // the wrapper holds the icon and its 10% stroke together, so they lift as one
    <span className="thumb-wrap" style={size ? { width: size, height: size } : null}>
      <Squircle radius={radius} className="thumb" border="currentColor" style={size ? { width: size, height: size } : null} data-thumb={game.slug}>
        {game.icon ? <IconImg game={game} lazy /> : <span className="thumb-ph">{game.name.slice(0, 2)}</span>}
        {tag}
        <span className="thumb-glare" aria-hidden="true" />
      </Squircle>
    </span>
  );
}

// Cards don't re-render when a game opens (the player hides the open card with
// one CSS rule), so opening a game never makes the whole page redraw.
export const GameCard = memo(function GameCard({ game }) {
  const { openGame } = useContext(PlayerContext);
  const fresh = freshness(game);
  const ref = useRef(null);
  // A real link to the game's page, so search engines can follow it from here (and
  // a middle-click or Cmd-click opens it in a new tab); a plain click opens the
  // player in place, as it always has.
  const open = (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const el = ref.current?.querySelector('[data-thumb]');
    openGame(game.slug, el?.getBoundingClientRect());
  };
  // Apple TV-style hover: the icon tilts toward the pointer and a sheen follows it.
  // Measured against the card itself (which never moves), so the tilt can't feed back.
  const tilt = (e) => {
    if (e.pointerType === 'touch') return;
    const card = ref.current, wrap = card?.firstElementChild;
    if (!wrap) return;
    const b = card.getBoundingClientRect(), size = wrap.offsetWidth || 1;
    const x = Math.min(Math.max((e.clientX - b.left) / size, 0), 1);
    const y = Math.min(Math.max((e.clientY - b.top) / size, 0), 1);
    // a gentle tilt (±5°)
    wrap.style.setProperty('--ry', `${(x - 0.5) * 10}deg`);
    wrap.style.setProperty('--rx', `${(0.5 - y) * 10}deg`);
    // the light is a reflection of something above the screen: it stays on the
    // top half and only drifts a little the other way as the card turns
    wrap.style.setProperty('--gx', `${50 + (0.5 - x) * 36}%`);
    wrap.style.setProperty('--gy', `${4 + (0.5 - y) * 14}%`);
  };
  const untilt = () => {
    const wrap = ref.current?.firstElementChild;
    if (!wrap) return;
    wrap.style.setProperty('--rx', '0deg');
    wrap.style.setProperty('--ry', '0deg');
  };
  return (
    <a
      ref={ref}
      href={`/play/${encodeURIComponent(game.slug)}`}
      draggable={false}
      className="card"
      onClick={open}
      onPointerMove={tilt}
      onPointerLeave={untilt}
      data-card={game.slug}
    >
      <Thumb game={game} tag={fresh && <FreshTab game={game} kind={fresh} />} />
      <span className="card-name">{game.name}</span>
    </a>
  );
});

// `startOver`: when this changes, the row goes back to its first game. (When one
// is added at the front the browser keeps hold of the card that was first, which
// leaves the new one scrolled out of sight.)
export function Row({ title, adornment, games, seeAll, empty, startOver }) {
  const light = useLight();
  const scroller = useRef(null);
  useLayoutEffect(() => {
    if (startOver === undefined) return undefined;
    const reset = () => { if (scroller.current) scroller.current.scrollLeft = 0; };
    reset();
    // and again once the browser has settled the row
    const r = requestAnimationFrame(reset);
    return () => cancelAnimationFrame(r);
  }, [startOver]);
  if (!games?.length && !empty) return null;
  return (
    <section className="row">
      <header className="row-head">
        {/* (the adornment hangs off the last letter, wherever the title wraps) */}
        <h2>{adornment ? <span className="title-text">{title}<span className="title-end">{'\u2060'}{adornment}</span></span> : title}</h2>
        {seeAll && (
          <Squircle as="button" radius={14} border={light ? '#000000' : '#ffffff'} borderOpacity={0.15} type="button" className="see-all" onClick={() => navigate(seeAll)}><span className="lbl">See all</span><Icon icon={ArrowRight01Icon} size={14} /></Squircle>
        )}
      </header>
      {games?.length ? (
        <div className="row-scroll" ref={scroller}>
          {games.map((g) => <GameCard key={g.slug} game={g} />)}
        </div>
      ) : <p className="muted row-empty">{empty}</p>}
    </section>
  );
}

// A grid draws a screenful of cards straight away and the rest a batch at a time
// as you scroll toward them: each icon's corners take a few milliseconds to set
// up, so hundreds at once (a one-letter search, All Games) would freeze the page.
const BATCH = 24;
export function Grid({ games }) {
  const [n, setN] = useState(BATCH);
  const [was, setWas] = useState(games);
  if (was !== games) { setWas(games); setN(BATCH); }      // new results start from the top again
  const end = useRef(null);
  const more = n < games.length;
  useEffect(() => {
    if (!more) return undefined;
    // keeps adding while the end is within a screen or so of view
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setN((k) => k + BATCH); }, { rootMargin: '0px 0px 900px 0px' });
    io.observe(end.current);
    return () => io.disconnect();
  }, [more, n]);
  return (
    <>
      <div className="grid">{games.slice(0, n).map((g) => <GameCard key={g.slug} game={g} />)}</div>
      {more && <div ref={end} aria-hidden="true" />}
    </>
  );
}

export const categoryTitle = label;
