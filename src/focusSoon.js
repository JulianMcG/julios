// Put the keyboard in a search field the moment it opens, and keep it there while the
// thing that opened it settles. A plain focus() isn't enough on its own: a nav tab opens
// its page on the press, and the browser then moves focus to that tab as the press
// lands; and over a game, the game's frame can take the keyboard back a moment later.
// So this focuses now, again on the next frame, when the press comes up, if the window
// loses focus to the game, and once more after the opening animation. It stops early
// if you've clicked into some other field yourself.
const FIELD = /^(INPUT|TEXTAREA|SELECT)$/;

export function focusSoon(get, { settle = 300, watch = 900 } = {}) {
  let done = false;
  const go = () => {
    const el = get();
    if (done || !el || !el.isConnected) return;
    const a = document.activeElement;
    if (a === el) return;
    if (a && a !== document.body && (FIELD.test(a.tagName) || a.isContentEditable)) { stop(); return; }   // you chose another field
    try { el.focus({ preventScroll: true }); } catch { /* gone */ }
  };
  const later = () => setTimeout(go, 0);
  const raf = requestAnimationFrame(go);
  const t1 = setTimeout(go, settle);
  const t2 = setTimeout(() => stop(), watch);
  window.addEventListener('pointerup', go, true);
  window.addEventListener('mouseup', go, true);
  window.addEventListener('blur', later);
  function stop() {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    clearTimeout(t1);
    clearTimeout(t2);
    window.removeEventListener('pointerup', go, true);
    window.removeEventListener('mouseup', go, true);
    window.removeEventListener('blur', later);
  }
  go();
  return stop;
}
