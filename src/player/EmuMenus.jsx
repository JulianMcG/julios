// Julio's Emulator's two menus in the player bar: Saves (save now, or go back to
// an earlier save) and Controls (which key does what). Both talk to the emulator
// page through the window.__juliosEmu it offers once a game of yours is playing,
// and the game holds still while either is open.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { generatePath } from '@lisse/core/path';
import { AnimatePresence, motion } from 'motion/react';
import { Cancel01Icon, FloppyDiskIcon, GameController01Icon, RefreshIcon } from '@hugeicons/core-free-icons';
import { gameActions } from '../gameControls.js';
import { toast } from '../components/Toast.jsx';
import { Icon, Squircle } from '../components/ui.jsx';

function Pop({ side, wide, children }) {
  return (
    <motion.div
      className="menu-wrap more-menu"
      initial={{ opacity: 0, scale: 0.95, y: side ? 5 : -5 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
      transition={{ type: 'spring', stiffness: 560, damping: 38 }}
    >
      <Squircle radius={16} className={`m-menu emu-menu${wide ? ` wide ${wide === true ? '' : wide}` : ''}`} border="#2a2b31">{children}</Squircle>
    </motion.div>
  );
}

// the game holds still while a menu is open
function useHold(emu) {
  useEffect(() => {
    const e = emu();
    e?.hold?.();
    return () => { e?.release?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const day = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
function when(at) {
  const d = new Date(at), now = new Date(), mins = Math.round((now - d) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(now) - start(d)) / 864e5);
  if (days === 0) return `Today at ${clock.format(d)}`;
  if (days === 1) return `Yesterday at ${clock.format(d)}`;
  return `${day.format(d)} at ${clock.format(d)}`;
}

export function SavesMenu({ emu, game, side, ready, onDone }) {
  useHold(emu);
  const [saves, setSaves] = useState(null);
  const [busy, setBusy] = useState(false);
  const [doomed, setDoomed] = useState(null);     // the save whose delete is waiting to be confirmed
  const [cloud, setCloud] = useState(() => emu()?.cloud?.() ?? null);     // saves going to your account: true, false (signed out), null (not known)
  const refresh = () => emu()?.saves().then((l) => { setSaves(l); setCloud(emu()?.cloud?.() ?? null); }).catch(() => setSaves([]));
  useEffect(() => { refresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    const e = emu();
    if (!ready || !e || busy) return;
    setBusy(true);
    e.save().then(() => { toast(FloppyDiskIcon, 'Game saved', { game, look: 'good' }); onDone(); })
      .catch(() => { setBusy(false); toast(FloppyDiskIcon, 'This game couldn’t be saved', { game, look: 'bad' }); });
  };
  const load = (s) => {
    const e = emu();
    if (!ready || !e) return;
    e.load(s.key).then(() => { toast(FloppyDiskIcon, `Back to ${when(s.at).replace(/^[A-Z]/, (c) => c.toLowerCase()).replace(/^just now$/, 'your last save')}`, { game }); onDone(); })
      .catch(() => toast(FloppyDiskIcon, 'That save couldn’t be loaded', { game, look: 'bad' }));
  };
  const remove = (s) => {
    emu()?.remove(s.key).then(() => { setDoomed(null); setSaves((l) => l.filter((x) => x.key !== s.key)); }).catch(() => {});
  };

  return (
    <Pop side={side} wide="saves">
      <div className="sv-head">
        <div className="sv-titles">
          <span className="sv-title">Saves</span>
          <span className="sv-game">{game.name}</span>
        </div>
        <Squircle as="button" radius={18} type="button" className="sv-now" onClick={save} aria-disabled={!ready || busy || undefined}>
          <Icon icon={FloppyDiskIcon} size={17} /><span className="lbl">{!ready ? 'Starting…' : busy ? 'Saving…' : 'Save now'}</span>
        </Squircle>
      </div>
      {saves && !saves.length ? (
        <div className="sv-empty">
          <Squircle as="span" radius={22} className="sv-empty-icon"><Icon icon={FloppyDiskIcon} size={22} /></Squircle>
          <span className="sv-empty-title">No saves yet</span>
          <span className="sv-empty-text">Save now, and you can come back to this exact moment whenever you like. The game also saves itself every few minutes.</span>
        </div>
      ) : (
        <div className="sv-grid">
          <AnimatePresence initial={false}>
            {(saves || []).map((s, i) => (
              <motion.div key={s.key} className="sv-cell" layout initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }} transition={{ type: 'spring', stiffness: 500, damping: 36 }}>
                <button type="button" className="sv-card" onClick={() => load(s)} aria-disabled={!ready || undefined} aria-label={`Go back to ${when(s.at)}`}>
                  <Squircle as="span" radius={12} className="sv-shot" border="#ffffff" borderOpacity={0.08}>
                    {s.thumb ? <img src={s.thumb} alt="" /> : <Icon icon={FloppyDiskIcon} size={22} />}
                    <Squircle as="span" radius={14} className="sv-go"><span className="lbl">Go back</span></Squircle>
                  </Squircle>
                  <span className="sv-meta">
                    <span className="sv-when">{when(s.at)}</span>
                    {s.auto && <span className="sv-latest">Auto save</span>}
                    {i === 0 && !s.auto && <span className="sv-latest">Latest</span>}
                    {cloud === true && s.big && <span className="sv-latest" title="Too big to keep with your account">This computer only</span>}
                  </span>
                </button>
                {doomed === s.key ? (
                  <Squircle as="button" radius={13} type="button" className="sv-confirm" onClick={() => remove(s)} onBlur={() => setDoomed(null)} autoFocus><span className="lbl">Delete</span></Squircle>
                ) : (
                  <Squircle as="button" radius={13} type="button" className="sv-del" onClick={() => setDoomed(s.key)} aria-label="Delete this save" title="Delete"><Icon icon={Cancel01Icon} size={13} /></Squircle>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      {cloud !== null && (
        <p className="sv-cloud">{cloud ? 'Your saves follow your Julio’s account. The game file stays on this computer.' : 'Sign in to keep these saves on every computer you play on.'}</p>
      )}
    </Pop>
  );
}

// while a key is being chosen, Escape belongs to that (the bar's menus leave it alone)
export const capturing = { on: false };

// the four directions as a little cross of keys, the rest as rows
function Key({ b, listening, onPick, big }) {
  const on = listening === b.id;
  return (
    <Squircle as="button" radius={9} type="button" className={`emu-key${on ? ' listening' : ''}${big ? ' big' : ''}${b.key ? '' : ' none'}`} onClick={() => onPick(b.id)}
      aria-label={`${b.group === 'buttons' ? b.label : `${b.group} ${b.label}`}: ${on ? 'press a key' : b.key || 'no key'}`}>
      {on ? '…' : b.key || '–'}
    </Squircle>
  );
}
function Cross({ name, keys, listening, onPick }) {
  const at = (l) => keys.find((k) => k.label === l);
  return (
    <div className="emu-cross">
      <div className="emu-cross-grid">
        <span /><Key b={at('Up')} listening={listening} onPick={onPick} /><span />
        <Key b={at('Left')} listening={listening} onPick={onPick} /><Squircle as="span" radius={8} className="emu-cross-mid" /><Key b={at('Right')} listening={listening} onPick={onPick} />
        <span /><Key b={at('Down')} listening={listening} onPick={onPick} /><span />
      </div>
      <span className="emu-cross-name">{name}</span>
    </div>
  );
}

export function ControlsMenu({ emu, game, side, ready }) {
  const acts = gameActions(game.core, game.file, game.name) || {};
  useHold(emu);
  const [list, setList] = useState(() => emu()?.controls() || []);
  const [listening, setListening] = useState(null);
  const listen = useRef(null);
  listen.current = listening;

  // the next key pressed is the new one; Escape keeps the old
  useEffect(() => {
    capturing.on = listening != null;
    if (listening == null) return undefined;
    const down = (e) => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.key === 'Escape') { setListening(null); return; }
      try { setList(emu().setKey(listen.current, e.keyCode)); } catch { /* not started */ }
      setListening(null);
    };
    window.addEventListener('keydown', down, true);
    return () => { capturing.on = false; window.removeEventListener('keydown', down, true); };
  }, [listening]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (id) => { if (ready) setListening((l) => (l === id ? null : id)); };
  const groups = [];
  list.filter((b) => b.group !== 'buttons').forEach((b) => {
    let g = groups.find((x) => x.name === b.group);
    if (!g) groups.push(g = { name: b.group, keys: [] });
    g.keys.push(b);
  });
  const buttons = list.filter((b) => b.group === 'buttons');

  return (
    <Pop side={side} wide>
      <div className="emu-head">
        <span className="emu-title">Controls</span>
        <span className="emu-sub">{emu()?.system?.() || ''}</span>
      </div>
      {!ready ? <div className="emu-empty">The game is still starting.</div> : (
        <>
          <div className="emu-hint">{listening != null ? 'Press the key you want. Esc keeps the old one.' : 'Click a key to change it.'}</div>
          <div className="emu-pads">
            {groups.map((g) => <Cross key={g.name} name={acts[g.name] ? `${acts[g.name]} · ${g.name}` : g.name} keys={g.keys} listening={listening} onPick={pick} />)}
          </div>
          <div className="emu-buttons">
            {[...buttons].sort((x, y) => (acts[y.label] ? 1 : 0) - (acts[x.label] ? 1 : 0)).map((b) => (
              <Squircle radius={10} key={b.id} className={`emu-row${acts[b.label] ? ' known' : ''}`}>
                <span className="emu-btn">
                  {acts[b.label] ? <><span className="emu-act">{acts[b.label]}</span><span className="emu-pad">{b.label}</span></> : b.label}
                </span>
                <Key b={b} listening={listening} onPick={pick} big />
              </Squircle>
            ))}
          </div>
          <div className="m-line" />
          <Squircle as="button" type="button" radius={10} className="m-item" onClick={() => { setListening(null); try { setList(emu().resetControls()); } catch { /* not started */ } }}>
            <Icon icon={RefreshIcon} size={18} /><span className="lbl">Reset to the usual keys</span>
          </Squircle>
          <div className="emu-foot"><Icon icon={GameController01Icon} size={14} />A controller works too: plug it in and press any button.</div>
        </>
      )}
    </Pop>
  );
}

// The first time a game of yours starts (or from the … menu): the page dims and a spotlight steps
// across the buttons along the top, with a short note beside each. The spotlight and its note are
// one piece, so they always move together, under the button with the bar along the top and beside
// it with the bar down the side. The game holds still meanwhile. Arrows or Return to move, Esc to leave.
export function EmuTour({ steps, intro, emu, onDone }) {
  useHold(emu);
  const [at, setAt] = useState(-1);          // -1: the opening note, before the first button
  const [hole, setHole] = useState(null);
  const step = at >= 0 ? steps[at] : null;
  const last = at === steps.length - 1;
  // the game's cartridge, from the emulator page (asked again for a moment if the page isn't ready yet)
  const [cart, setCart] = useState(null);
  useEffect(() => {
    let tries = 0;
    const ask = () => { try { const c = emu()?.cartridge?.(230, 170); if (c) { setCart(c); return true; } } catch { /* not yet */ } return false; };
    if (ask()) return undefined;
    const t = setInterval(() => { if (ask() || ++tries > 30) clearInterval(t); }, 300);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => (last ? onDone() : setAt((i) => i + 1));
  const back = () => setAt((i) => Math.max(-1, i - 1));

  useEffect(() => {
    if (!step) { setHole(null); return undefined; }
    const place = () => {
      const el = document.querySelector(`[data-tour="${step.id}"]`);
      if (!el) { setHole(null); return; }
      const r = el.getBoundingClientRect(), pad = 4;
      setHole({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [step]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onDone(); }
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); back(); }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });

  const W = 300, H = 190, GAP = 14;
  const holePath = hole ? generatePath(hole.w, hole.h, { radius: 15, smoothing: 0.6 }) : '';
  const move = { type: 'spring', stiffness: 420, damping: 40 };
  // where the note sits, measured from the spotlight's own corner, kept on screen
  let side = false, nx = 0, ny = 0, tip = 0;
  if (hole) {
    side = hole.x + hole.w < 200 || hole.y + hole.h + GAP + H > window.innerHeight;
    if (side) {
      nx = hole.w + GAP;
      const top = Math.min(window.innerHeight - H - 16, Math.max(16, hole.y + hole.h / 2 - 34));
      ny = top - hole.y; tip = hole.h / 2 - ny;
    } else {
      const left = Math.min(window.innerWidth - W - 16, Math.max(16, hole.x + hole.w / 2 - W / 2));
      nx = left - hole.x; ny = hole.h + GAP; tip = hole.w / 2 - nx;
    }
  }
  const foot = at < 0 ? (
    <div className="tour-foot center">
      <Squircle as="button" radius={21} type="button" className="tour-btn big" onClick={onDone}><span className="lbl">Skip</span></Squircle>
      <Squircle as="button" radius={21} type="button" className="tour-btn big strong" onClick={next} autoFocus><span className="lbl">Show me around</span></Squircle>
    </div>
  ) : (
    <div className="tour-foot">
      <span className="tour-count">{at + 1} of {steps.length}</span>
      <span className="tour-acts">
        <Squircle as="button" radius={17} type="button" className="tour-btn" onClick={back}><span className="lbl">Back</span></Squircle>
        <Squircle as="button" radius={17} type="button" className="tour-btn strong" onClick={next} autoFocus>
          <span className="lbl">{last ? 'Done' : 'Next'}</span>
        </Squircle>
      </span>
    </div>
  );

  return createPortal(
    <div className="tour" role="dialog" aria-modal="true" aria-label="A quick look around">
      <svg className="tour-shade" width="100%" height="100%" aria-hidden="true">
        <defs>
          <mask id="tour-window">
            <rect width="100%" height="100%" fill="#fff" />
            {hole && <motion.path d={holePath} fill="#000" initial={false} animate={{ x: hole.x, y: hole.y }} transition={move} />}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgb(0 0 0 / 0.6)" mask="url(#tour-window)" />
        {hole && <motion.path d={holePath} fill="none" stroke="rgb(255 255 255 / 0.5)" strokeWidth="1.5" initial={false} animate={{ x: hole.x, y: hole.y }} transition={move} />}
      </svg>
      <div className="tour-block" />
      <AnimatePresence initial={false}>
        {!hole ? (
          <motion.div key="intro" className="tour-note intro"
            initial={{ opacity: 0, scale: 0.97, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
            <div className="tour-intro">
              {/* the cartridge sits on top of the card, hanging off its top edge */}
              {cart && <Cart c={cart} />}
              <Squircle radius={26} className="tour-in big" border="#36363d" style={cart ? { paddingTop: cart.h * 0.42 + 22 } : undefined}>
                <span className="tour-title big">{intro.title}</span>
                <span className="tour-text">{intro.text}</span>
                {foot}
              </Squircle>
            </div>
          </motion.div>
        ) : (
          <motion.div key="spot" className="tour-spot"
            initial={{ opacity: 0, left: hole.x, top: hole.y, width: hole.w, height: hole.h }}
            animate={{ opacity: 1, left: hole.x, top: hole.y, width: hole.w, height: hole.h }}
            exit={{ opacity: 0 }} transition={{ ...move, opacity: { duration: 0.18 } }}>
            <motion.div className="tour-note" style={{ width: W }} initial={false} animate={{ x: nx, y: ny }} transition={move}>
              <Squircle radius={18} className="tour-in" border="#36363d">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={at} className="tour-words" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                    <span className="tour-title">{step.title}</span>
                    <span className="tour-text">{step.text}</span>
                  </motion.div>
                </AnimatePresence>
                {foot}
              </Squircle>
              {/* the tail is part of the bubble: same fill, its edges carry on the bubble's own outline */}
              <motion.svg className={`tour-tail${side ? ' side' : ''}`} initial={false} animate={side ? { top: tip - 12, left: -10 } : { left: tip - 12, top: -10 }} transition={move}
                width={side ? 11 : 24} height={side ? 24 : 11} viewBox={side ? '0 0 11 24' : '0 0 24 11'} aria-hidden="true">
                {side ? <>
                  <path d="M10.5 0 C10.5 6 1 9 1 12 C1 15 10.5 18 10.5 24" fill="var(--surface)" stroke="#36363d" strokeWidth="1" />
                  <rect x="9.7" y="0.6" width="2" height="22.8" fill="var(--surface)" />
                </> : <>
                  <path d="M0 10.5 C6 10.5 9 1 12 1 C15 1 18 10.5 24 10.5" fill="var(--surface)" stroke="#36363d" strokeWidth="1" />
                  <rect x="0.6" y="9.7" width="22.8" height="2" fill="var(--surface)" />
                </>}
              </motion.svg>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

// the game's own cartridge, turning slowly, built from the same layers as on the add screen
function Cart({ c }) {
  return (
    <div className="tour-cart-scene" style={{ height: c.h + 24, marginBottom: -(c.h * 0.42 + 24) }}>
      <motion.div className="tour-cart" style={{ width: c.w, height: c.h }}
        initial={{ rotateY: -24, rotateX: 10, y: 6, opacity: 0 }}
        animate={{ rotateY: [-24, -8, -24], rotateX: [10, 5, 10], y: [0, -7, 0], opacity: 1 }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', opacity: { duration: 0.4, repeat: 0 } }}>
        {c.slices.map((x, i) => <img key={i} src={x.src} alt="" style={{ transform: `translateZ(${x.z.toFixed(2)}px)` }} />)}
        <img src={c.face} alt="" />
        {c.art && <img src={c.art} alt="" />}
      </motion.div>
      <span className="tour-cart-shadow" style={{ width: c.w * 0.8 }} />
    </div>
  );
}
