// Giving the keyboard back to the game.
//
// Pressing one of our buttons moves the keyboard to it. Clicking the game would
// normally move it back, but many games cancel the browser's own handling of
// their clicks, and with it the focus. So the player hands it back itself.

// Focus a frame, and the frames inside it that we can see into: wrapper pages
// hold the real game in a frame of their own.
export function focusFrame(frame, depth = 0) {
  if (!frame) return;
  try { frame.focus({ preventScroll: true }); } catch { /* gone */ }
  let doc = null;
  try {
    frame.contentWindow.focus();      // allowed on other websites too
    doc = frame.contentDocument;
  } catch { /* other website */ }
  if (!doc || depth > 3) return;      // another website: it remembers what it had focused

  const was = doc.activeElement;
  if (was && was !== doc.body && was !== doc.documentElement) {
    if (was.tagName === 'IFRAME') focusFrame(was, depth + 1);
    return;                           // the game had something focused: leave it
  }
  // nothing focused yet: the biggest thing on the page is the game
  let best = null, area = 0;
  for (const el of doc.querySelectorAll('iframe,canvas,ruffle-player,ruffle-embed,ruffle-object,object,embed')) {
    const r = el.getBoundingClientRect();
    if (r.width * r.height > area) { area = r.width * r.height; best = el; }
  }
  if (!best || area < 4000) return;
  if (best.tagName === 'IFRAME') focusFrame(best, depth + 1);
  else if (best.hasAttribute('tabindex') || best.tabIndex >= 0) best.focus({ preventScroll: true });
}

// Is the person typing in one of our own fields?
export function typing() {
  const a = document.activeElement;
  return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable);
}
