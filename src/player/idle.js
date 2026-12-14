// Is anyone actually playing?
//
// Play time only counts while the player is doing something. After a minute
// with no sign of them it stops, and the next sign starts it again.
//
// Most games run on another website inside our frame, and the browser hides
// what's typed or clicked there. What we can still see:
// - anything on our own page, and inside games served from this site (and the
//   frames inside those)
// - a click, tap or key press anywhere in the game, even on another website:
//   the browser tells every frame above it that the person just did something
//   (navigator.userActivation)
// - the keyboard moving into the game, the window coming back, the tab showing
// - buttons and sticks on a game controller

export const IDLE_MS = 60_000;

const INPUT = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'];
const LOOK_MS = 500;     // (a click or key press shows up there for a second or so)

export function watchActivity(getFrame) {
  let last = Date.now();
  const saw = () => { last = Date.now(); };
  const hooked = new WeakSet();
  const off = [];

  const hook = (w) => {
    if (hooked.has(w)) return;
    hooked.add(w);
    for (const type of INPUT) w.addEventListener(type, saw, { capture: true, passive: true });
    off.push(() => { for (const type of INPUT) try { w.removeEventListener(type, saw, { capture: true }); } catch { /* gone */ } });
  };

  // our page
  hook(window);
  const back = () => { if (!document.hidden) saw(); };
  const away = () => { if (document.activeElement === getFrame()) saw(); };   // clicked into the game
  window.addEventListener('focus', saw);
  window.addEventListener('blur', away);
  document.addEventListener('visibilitychange', back);
  off.push(() => {
    window.removeEventListener('focus', saw);
    window.removeEventListener('blur', away);
    document.removeEventListener('visibilitychange', back);
  });

  // frames we can see into (a restart or a game's own frames bring new ones)
  const reach = (w, depth) => {
    let ok = false;
    try { ok = !!w.document; } catch { /* another website */ }
    if (ok) hook(w);
    if (depth >= 3) return;
    let n = 0;
    try { n = w.frames.length; } catch { /* gone */ }
    for (let i = 0; i < n; i++) { try { reach(w.frames[i], depth + 1); } catch { /* gone */ } }
  };

  let pads = '';
  const look = () => {
    const f = getFrame();
    if (f?.contentWindow) reach(f.contentWindow, 0);
    if (navigator.userActivation?.isActive) saw();
    try {
      const now = [...(navigator.getGamepads?.() || [])].filter(Boolean)
        .map((p) => p.buttons.map((b) => (b.pressed ? 1 : 0)).join('') + p.axes.map((a) => Math.round(a * 4)).join(',')).join('|');
      if (now !== pads) { if (pads) saw(); pads = now; }
    } catch { /* not allowed here */ }
  };
  const t = setInterval(look, LOOK_MS);
  look();

  return {
    active: () => Date.now() - last < IDLE_MS,
    stop: () => { clearInterval(t); off.forEach((f) => f()); },
  };
}
