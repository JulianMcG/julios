// Live ambient light around the game. Two ways of making the same picture:
//
// 1. Games on this site hand over a tiny copy of their picture (see bridge.js).
//    It's enlarged, blurred and blended over time.
// 2. Games on other websites can't be read by any script. But the browser's own
//    compositor already has their pixels on screen, and `backdrop-filter` can
//    blur whatever is painted behind an element, including another site's frame.
//    So a see-through sheet lies over the whole window with a hole cut out where
//    the game is: the blur spills the game's live colours into the gap around it.
//    Nothing is read or recorded; the page itself never sees the pixels.
import { useEffect, useRef, useState } from 'react';

const GLOW = 0.26;          // strength of the glow
const SHEET_GLOW = 0.27;    // the sheet's, balanced against GLOW (a bit softer on top, brighter at the sides)
const GRACE = 1500;         // how long a game gets to hand over its picture

// The sheet works on every single frame the game draws, so anything it does
// delays the game reaching the screen. Keep it to one plain blur: also enlarging
// the picture (an SVG filter, to match .ambient-live exactly) cost 3x as much,
// and was felt as late clicks and drags.
const SHEET_FILTER = 'blur(80px) saturate(1.5)';

// The whole window with a rounded hole where the game is.
function holePath(W, H, { top: t, left: l, width: w, height: h }, r) {
  const a = `a${r} ${r} 0 0 1`;
  return `path(evenodd, "M0 0H${W}V${H}H0Z M${l + r} ${t}h${w - 2 * r}${a} ${r} ${r}v${h - 2 * r}${a} ${-r} ${r}h${-(w - 2 * r)}${a} ${-r} ${-r}v${-(h - 2 * r)}${a} ${r} ${-r}Z")`;
}

// ---- slowdown guard --------------------------------------------------------
// Now and then the frame rate is measured while the sheet is up. Only if it's
// clearly low twice in a row is the sheet taken away for a moment, to see whether
// it's to blame: if that makes things a lot faster, it stays off for this game
// (the next game, or switching ambient mode off and on, gives it another chance).
// It used to look often and decide on one short reading, so a game's ordinary ups
// and downs could switch the glow off mid-game, and then off for every game after.
const SLOW_FPS = 40;      // below this, look again
const GAIN = 1.35;        // how much faster without the sheet counts as its fault
const EVERY = 15000;      // how often to look

const wait = (ms, dead) => new Promise((ok) => { const t = setTimeout(() => ok(true), ms); dead.push(() => { clearTimeout(t); ok(false); }); });

// frames per second over `ms`; null if the page was hidden meanwhile (those
// numbers mean nothing) or the sheet went away
function frameRate(ms, dead) {
  return new Promise((ok) => {
    let n = 0, t0 = 0, raf, hidden = document.hidden;
    const done = (v) => { cancelAnimationFrame(raf); ok(v); };
    dead.push(() => done(null));
    const tick = (t) => {
      if (document.hidden) hidden = true;
      if (!t0) t0 = t; else n++;
      if (t - t0 >= ms) done(hidden ? null : (n * 1000) / (t - t0));
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  });
}

async function guard(dead, isDead, setHeld, blame) {
  let slow = 0;
  while (await wait(EVERY, dead) && !isDead()) {
    if (document.hidden || !document.hasFocus()) { slow = 0; continue; }
    const withIt = await frameRate(3000, dead);
    if (isDead()) return;
    if (withIt === null || withIt >= SLOW_FPS) { slow = 0; continue; }
    if (++slow < 2) continue;          // once could be the game's own busy moment
    slow = 0;
    setHeld(true);
    if (!await wait(800, dead)) return;
    const without = await frameRate(2000, dead);
    if (isDead()) return;
    if (without !== null && without > withIt * GAIN) { blame(); return; }
    setHeld(false);
    if (without !== null) return;      // the game is slow by itself: leave it be
  }
}

const fade = (shown) => (shown ? 'opacity 2s ease-in-out' : 'opacity 0.35s ease');

function Sheet({ box, radius, shown }) {
  // mounted invisible, then faded in on the next frame
  const [up, setUp] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setUp(true));
    return () => cancelAnimationFrame(r);
  }, []);
  const on = shown && up;
  return (
    <div
      className="ambient-sheet"
      style={{
        clipPath: holePath(window.innerWidth, window.innerHeight, box, radius),
        WebkitBackdropFilter: SHEET_FILTER, backdropFilter: SHEET_FILTER,
        opacity: on ? SHEET_GLOW : 0, transition: fade(on),
      }}
    />
  );
}

export default function Ambient({ iframe, box, radius, ready, wanted, on, bgRef, onGlow }) {
  const ref = useRef(null);
  const [live, setLive] = useState(false);    // the game is handing over its picture
  const [sheet, setSheet] = useState(false);  // it isn't: use the sheet
  // the game only copies its picture while the glow can show (see bridge.js), once it's
  // known that it can hand one over at all (so turning the glow on later goes straight to it)
  const onRef = useRef(on);
  onRef.current = on;
  useEffect(() => {
    if (!ready) return undefined;
    const c = ref.current;
    const ctx = c.getContext('2d');
    let first = true, last = 0;
    // the game hands over a picture about 8 times a second: no need to look more often
    const tick = () => {
      if (document.hidden || (!first && !onRef.current)) return;
      let b = null;
      try { b = iframe.current?.contentWindow?.__julios; } catch { /* other website */ }
      const t = b?.ambientTime;
      if (!t || t === last || !b.ambient) return;
      last = t;
      ctx.globalAlpha = first ? 1 : 0.25;
      try { ctx.drawImage(b.ambient, 0, 0, c.width, c.height); } catch { return; }
      if (first) { first = false; setLive(true); }
    };
    const look = setInterval(tick, 60);
    const grace = setTimeout(() => setSheet(true), GRACE);
    return () => { clearInterval(look); clearTimeout(grace); };
  }, [ready, iframe]);

  useEffect(() => {
    if (!ready) return;
    try { iframe.current?.contentWindow?.__julios?.setAmbient?.(on || !live); } catch { /* other website */ }
  }, [on, live, ready, iframe]);

  // the guard's verdict, for this game only; switching ambient mode off and on gives
  // the sheet another chance
  const tooSlow = useRef(false);
  const [held, setHeld] = useState(false);
  const wasWanted = useRef(wanted);
  useEffect(() => {
    if (wanted && !wasWanted.current) { tooSlow.current = false; setHeld(false); }
    wasWanted.current = wanted;
  }, [wanted]);

  const visible = on && ready && (live || (sheet && !held));
  useEffect(() => { onGlow?.(visible); }, [visible, onGlow]);

  const guarding = on && ready && sheet && !live;
  useEffect(() => {
    if (!guarding || tooSlow.current) return undefined;
    let over = false;
    const dead = [];
    guard(dead, () => over, setHeld, () => { tooSlow.current = true; });
    return () => { over = true; dead.forEach((f) => f()); if (!tooSlow.current) setHeld(false); };
  }, [guarding]);

  // keep the sheet only while it's needed (plus its fade out): an unseen blur still costs power
  const sheetOn = visible && !live;
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (sheetOn) { setMounted(true); return undefined; }
    const t = setTimeout(() => setMounted(false), 400);
    return () => clearTimeout(t);
  }, [sheetOn]);

  const canvasOn = visible && live;
  return (
    <>
      <div className="ambient" ref={bgRef}>
        <canvas
          ref={ref}
          width={16}
          height={9}
          className="ambient-live"
          style={{
            top: box.top, left: box.left, width: box.width, height: box.height,
            opacity: canvasOn ? GLOW : 0, transition: fade(canvasOn),
          }}
        />
      </div>
      {(sheetOn || mounted) && <Sheet box={box} radius={radius} shown={sheetOn} />}
    </>
  );
}
