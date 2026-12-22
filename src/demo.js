// Preview copies only (never julios.games): a pretend account called "demo", with no
// friends and nothing in the bell, to see what someone new sees. Turn it on with
// ?demo in the address, or "Try the demo account" under Sign up; Sign out ends it.
// Nothing about it reaches the cloud: it isn't a real account, and the real one
// you might be signed into on the preview is left alone.
const KEY = 'julios:demo';
export const PREVIEW = typeof window !== 'undefined' && !/(^|\.)julios\.games$/.test(window.location.hostname);
export const DEMO_NAME = 'demo';

function on() {
  if (!PREVIEW) return false;
  try {
    if (/[?&]demo\b/.test(window.location.search)) sessionStorage.setItem(KEY, '1');
    return sessionStorage.getItem(KEY) === '1';
  } catch { return false; }
}
export const DEMO = on();

// (the page starts over, so everything that asked the cloud who you are asks again)
export function startDemo() {
  try { sessionStorage.setItem(KEY, '1'); } catch { /* then ?demo does it */ }
  window.location.assign('/?demo');
}
export function endDemo() {
  try { sessionStorage.removeItem(KEY); } catch { /* nothing to undo */ }
  window.location.assign(window.location.pathname.startsWith('/play/') ? window.location.pathname : '/explore');
}
