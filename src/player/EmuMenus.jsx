// Julio's Emulator's two menus in the player bar: Saves (save now, or go back to
// an earlier save) and Controls (which key does what). Both talk to the emulator
// page through the window.__juliosEmu it offers once a game of yours is playing,
// and the game holds still while either is open.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const refresh = () => emu()?.saves().then(setSaves).catch(() => setSaves([]));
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
          <span className="sv-empty-text">Save now, and you can come back to this exact moment whenever you like.</span>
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
                    {i === 0 && <span className="sv-latest">Latest</span>}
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

// The first time a game of yours starts: a few quick notes on the buttons along the top,
// one at a time, each pointing at its button. The game holds still meanwhile.
export function EmuTour({ steps, emu, onDone }) {
  useHold(emu);
  const [at, setAt] = useState(0);
  const [box, setBox] = useState(null);
  const step = steps[at];
  useEffect(() => {
    const place = () => {
      const el = document.querySelector(`[data-tour="${step.id}"]`);
      if (!el) { setBox(null); return; }
      const r = el.getBoundingClientRect();
      setBox({ x: r.left + r.width / 2, y: r.bottom, cy: r.top + r.height / 2 });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [step.id]);
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onDone(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onDone]);
  const last = at === steps.length - 1;
  const W = 280;
  const left = box ? Math.min(window.innerWidth - W - 12, Math.max(12, box.x - W / 2)) : window.innerWidth / 2 - W / 2;
  // on the page itself, so the bar's own movement can't carry it off its button
  return createPortal(
    <>
      {box && <span className="emu-tour-ring" style={{ left: box.x, top: box.cy }} aria-hidden="true" />}
      <motion.div
        key={step.id}
        className="emu-tour"
        role="dialog"
        aria-label={step.title}
        style={{ left, top: box ? box.y + 14 : 90, width: W }}
        initial={{ opacity: 0, y: -6, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
      >
        {box && <span className="emu-tour-arrow" style={{ left: box.x - left }} aria-hidden="true" />}
        <Squircle radius={16} className="emu-tour-card" border="#36363d">
          <span className="emu-tour-count">{at + 1} of {steps.length}</span>
          <span className="emu-tour-title">{step.title}</span>
          <span className="emu-tour-text">{step.text}</span>
          <div className="emu-tour-row">
            {!last && <button type="button" className="emu-tour-skip" onClick={onDone}>Skip</button>}
            <Squircle as="button" radius={15} type="button" className="emu-tour-next" onClick={() => (last ? onDone() : setAt(at + 1))} autoFocus>
              <span className="lbl">{last ? 'Got it' : 'Next'}</span>
            </Squircle>
          </div>
        </Squircle>
      </motion.div>
    </>,
    document.body,
  );
}
