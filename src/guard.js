// Games can't notify you, and can't open other websites in your browser. Every game
// plays in a sandboxed frame that can't open windows or tabs or move this page, and
// /bridge.js shuts off notifications inside it. Games share this site's address, so
// this page shuts them off too, in case a game reaches up into it.
export const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-modals allow-downloads allow-orientation-lock allow-presentation';

const denied = () => Promise.reject(new DOMException('Not allowed on Julio’s', 'NotAllowedError'));
function lock(w) {
  // (a notification that never shows; asking is always a no)
  function Quiet() { const t = new w.EventTarget(); t.close = () => {}; return t; }
  Quiet.permission = 'denied';
  Quiet.requestPermission = (cb) => { if (typeof cb === 'function') cb('denied'); return Promise.resolve('denied'); };
  Object.defineProperty(w, 'Notification', { value: Quiet, writable: false, configurable: false });
  if (w.ServiceWorkerContainer) w.ServiceWorkerContainer.prototype.register = denied;
  if (w.PushManager) { w.PushManager.prototype.subscribe = denied; w.PushManager.prototype.permissionState = () => Promise.resolve('denied'); }
}
lock(window);

// windows: only Julio's own (the Google sign-in starts blank)
const open = window.open.bind(window);
const ours = (url) => { try { return new URL(url, location.href).origin === location.origin; } catch { return false; } };
window.open = (url = '', ...rest) => (!url || ours(url) ? open(url, ...rest) : null);
// this page doesn't go anywhere else (a link in a game, or a game moving it)
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (a && !ours(a.href)) e.preventDefault();
}, true);
window.navigation?.addEventListener('navigate', (e) => { if (e.cancelable && !ours(e.destination.url)) e.preventDefault(); });

// a game that takes its own frame's sandbox off is stopped and started again with it on
export function keepSandboxed(frame, restart) {
  if (!frame) return undefined;
  const watch = new MutationObserver(() => {
    if (frame.getAttribute('sandbox') === SANDBOX) return;
    frame.setAttribute('sandbox', SANDBOX);
    restart();
  });
  watch.observe(frame, { attributes: true, attributeFilter: ['sandbox'] });
  return () => watch.disconnect();
}

// Full screen comes only from Julio's own button. A game that reaches up into this
// page and asks for it is told no, and full screen that started any other way is undone.
let fsOurs = false;
export function enterFullscreen(el = document.documentElement) {
  fsOurs = true;
  const asked = realFs.requestFullscreen?.call(el);
  return asked ? asked.catch((e) => { fsOurs = false; throw e; }) : Promise.reject(new TypeError('No full screen here'));
}
const realFs = {};
for (const name of ['requestFullscreen', 'webkitRequestFullscreen', 'webkitRequestFullScreen']) {
  const real = Element.prototype[name];
  if (real) realFs[name] = real;
}
function noFullscreen(w) {
  try {
    const E = w?.Element?.prototype;
    if (!E || E.__juliosNoFs) return;
    Object.defineProperty(E, '__juliosNoFs', { value: true });
    for (const name of ['requestFullscreen', 'webkitRequestFullscreen', 'webkitRequestFullScreen']) {
      if (!E[name]) continue;
      Object.defineProperty(E, name, {
        configurable: true, writable: true,
        value() { return name === 'requestFullscreen' ? Promise.reject(new w.TypeError('Not allowed on Julio’s')) : undefined; },
      });
    }
  } catch { /* another website's frame: its own browser rules apply */ }
}
noFullscreen(window);
// (and in any frame made on this page, so a game can't borrow a fresh copy from one)
const F = HTMLIFrameElement.prototype;
const frameWin = Object.getOwnPropertyDescriptor(F, 'contentWindow');
const frameDoc = Object.getOwnPropertyDescriptor(F, 'contentDocument');
Object.defineProperty(F, 'contentWindow', { configurable: true, get() { const w = frameWin.get.call(this); noFullscreen(w); return w; } });
Object.defineProperty(F, 'contentDocument', { configurable: true, get() { const d = frameDoc.get.call(this); if (d) noFullscreen(d.defaultView); return d; } });
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) { fsOurs = false; return; }
  if (!fsOurs) document.exitFullscreen().catch(() => {});
});
