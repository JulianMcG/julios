// Games can't notify you, and can't open other websites in your browser. Every game
// plays in a sandboxed frame that can't open windows or tabs or move this page, and
// /bridge.js shuts off notifications inside it. Games share this site's address, so
// this page shuts them off too, in case a game reaches up into it. The site's headers
// (vercel.json) also keep the camera, microphone, location and the like off, for the
// site and every game in it, where no game can turn them back on.
export const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-modals allow-downloads allow-orientation-lock';
// what a game may use: full screen, sound, controllers, copying. Everything else that
// asks you first is turned off by name.
export const ALLOW = [
  'fullscreen', 'autoplay', 'gamepad', 'clipboard-write',
  ...['camera', 'microphone', 'geolocation', 'display-capture', 'clipboard-read', 'payment', 'usb', 'serial', 'hid',
    'bluetooth', 'midi', 'idle-detection', 'local-fonts', 'window-management', 'storage-access',
    'publickey-credentials-get', 'identity-credentials-get', 'otp-credentials'].map((f) => `${f} 'none'`),
].join('; ');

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

// a game that takes its own frame's sandbox (or its limits) off is stopped and started
// again with them on
export function keepSandboxed(frame, restart) {
  if (!frame) return undefined;
  const watch = new MutationObserver(() => {
    if (frame.getAttribute('sandbox') === SANDBOX && frame.getAttribute('allow') === ALLOW) return;
    frame.setAttribute('sandbox', SANDBOX);
    frame.setAttribute('allow', ALLOW);
    restart();
  });
  watch.observe(frame, { attributes: true, attributeFilter: ['sandbox', 'allow'] });
  return () => watch.disconnect();
}
