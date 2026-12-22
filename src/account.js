// Your account, and keeping your things in the cloud (Neon, through /api). Who's
// signed in is kept in a cookie only the cloud can read.
import { useSyncExternalStore } from 'react';
import { changes, marked, merge } from './merge.js';
import { forget, getState, setState, subscribe } from './store.js';
import { DEMO, DEMO_NAME, endDemo } from './demo.js';

let userId = null;
// ready: we know who's signed in: id. off: there's no cloud here (`npm run dev` without
// a database). claim: an account from when Julio's used Clerk, still to get a password
// canGoogle: it's set up. google, hasPassword: the ways into this account. oops: what went wrong with Google
// renames: { left, again }: username changes left, and when the next one frees up
let status = { demo: false, ready: false, id: null, off: false, claim: null, canGoogle: false, google: false, hasPassword: true, oops: '', renames: null };
const listeners = new Set();
const setStatus = (s) => { status = { ...status, ...s }; listeners.forEach((l) => l()); };
export const useAccount = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => status);

export const getAccount = () => status;
export const onAccount = (l) => { listeners.add(l); };

export async function ask(path, method = 'GET', body, keepalive = false) {
  // (the demo account isn't real: nothing about accounts or friends goes to the cloud)
  if (DEMO && ['me', 'account', 'friends'].includes(path)) return { ok: false, status: 403, error: 'The demo account can’t do that.' };
  const text = body && JSON.stringify(body);
  const res = await fetch(`/api/${path}`, {
    method, body: text, keepalive: keepalive && (text?.length || 0) < 60000,
    headers: text ? { 'content-type': 'application/json' } : {},
  });
  return { ...(await res.json()), status: res.status, ok: res.ok };
}

// who's signed in?
export async function start() {
  if (DEMO) {
    setState({ user: { username: DEMO_NAME } });
    setStatus({ ready: true, off: false, demo: true, id: 'demo', canGoogle: false, google: false, hasPassword: false });
    return;
  }
  try {
    const r = await ask('me');
    if (r.off) { setStatus({ ready: true, off: true }); return; }
    if (!r.ok) return;                       // try again later; until then this device's copy does
    setStatus({ canGoogle: !!r.canGoogle });
    if (!r.id) { connect(null); return; }
    connect(r.id);
    arrive(r.id, r);
    sync();
  } catch { /* offline, or no cloud at all */ if (import.meta.env.DEV) setStatus({ ready: true, off: true }); }
}

// someone's signed in (id), or nobody (null)
export function connect(id) {
  userId = id;
  const had = getState().sync;
  const old = !id && had?.userId.startsWith('user_') && !had.own ? { id: had.userId, username: getState().user?.username || '' } : null;
  // signed out, or someone else signed in: the last person's things don't stay behind
  if (had && had.userId !== id && !old) forget();
  if (!id && !old && getState().user) setState({ user: null });
  setStatus({ ready: true, off: false, claim: old, id });
}
export const dropClaim = () => { forget(); setStatus({ claim: null }); };

// Each gives back '' if it worked, or what went wrong.
async function enter(body) {
  try {
    const r = await ask('account', 'POST', body);
    if (!r.ok) {
      if (r.claimed) dropClaim();
      return r.error || 'Something went wrong. Try again.';
    }
    connect(r.id);
    arrive(r.id, r);
    sync();
    return '';
  } catch { return 'Couldn’t reach Julio’s. Try again.'; }
}
export const signUp = (username, password) => enter({ do: 'signup', username, password, claim: status.claim?.id });
export const signIn = (username, password) => enter({ do: 'signin', username, password });
export async function claimName(username) {
  try {
    const r = await ask('account', 'POST', { do: 'name', username });
    if (!r.ok) return r.error;
    if (r.id === userId) setState({ user: { username: r.username } });
    return '';
  } catch { return 'Couldn’t reach Julio’s. Try again.'; }
}
// Google, in a little window of its own. (It has to open right on the click, or it's blocked.)
export async function withGoogle(link = false) {
  setStatus({ oops: '' });
  const w = 480, h = 640;
  const win = window.open('', 'julios-google', `popup,width=${w},height=${h},left=${Math.round(window.screenX + (window.outerWidth - w) / 2)},top=${Math.round(window.screenY + (window.outerHeight - h) / 2)}`);
  try {
    if (!win) throw new Error('Your browser blocked the Google window. Allow pop-ups and try again.');
    win.document.title = 'Julio’s';
    win.document.body.style.background = '#101115';
    const r = await ask('account', 'POST', { do: 'google', link, claim: status.claim?.id });
    if (!r.ok) throw new Error(r.error);
    win.location.replace(r.url);
  } catch (e) {
    win?.close();
    setStatus({ oops: e instanceof TypeError ? 'Couldn’t reach Julio’s. Try again.' : e.message });
  }
}
new BroadcastChannel('julios').onmessage = (e) => {
  if (e.data?.google === undefined) return;
  if (e.data.google) setStatus({ oops: String(e.data.google) });
  else start();
};
export async function changePassword(current, next) {
  try {
    const r = await ask('account', 'POST', { do: 'password', current, next });
    if (r.ok) setStatus({ hasPassword: true });
    return r.ok ? '' : r.error;
  } catch { return 'Couldn’t reach Julio’s. Try again.'; }
}
// a new username, for an account that already has one (a few times a month)
export async function changeName(username) {
  try {
    const r = await ask('account', 'POST', { do: 'rename', username });
    if (r.renames) setStatus({ renames: r.renames });
    if (!r.ok) return r.error || 'Something went wrong. Try again.';
    if (r.id === userId) setState({ user: { username: r.username } });
    return '';
  } catch { return 'Couldn’t reach Julio’s. Try again.'; }
}
// for good. `proof`: your password, or your username if you don't have one
export async function deleteAccount(proof) {
  try {
    const r = await ask('account', 'POST', { do: 'delete', ...(status.hasPassword ? { current: proof } : { username: proof }) });
    if (!r.ok) return r.error;
    connect(null);
    return '';
  } catch { return 'Couldn’t reach Julio’s. Try again.'; }
}
// false if it couldn't (offline): then you're still signed in
export async function leave() {
  if (DEMO) { setState({ user: null }); endDemo(); return true; }
  await sync();      // anything not saved yet goes up first
  try { if (!(await ask('account', 'POST', { do: 'signout' })).ok) return false; } catch { return false; }
  connect(null);
  return true;
}

/* ---------- syncing ---------- */
// getState().sync: { userId, version, base, pending, own }
//   own: signed in with Julio's, not with Clerk back when
//   base: the copy this device and the cloud last agreed on
//   pending: a save that was sent and not yet confirmed. If the cloud turns out to
//   have it, it's counted in `base`, so time played isn't added twice.
let running = null, again = false, lastPull = 0;

export function sync(opts = {}) {
  if (!userId) return Promise.resolve();
  if (running) { again = again || !!opts.pull; return running; }
  running = run(opts).catch((e) => console.warn('Sync will try again:', e.message)).finally(() => {
    running = null;
    if (again) { again = false; sync({ pull: true }); }
  });
  return running;
}

function arrive(id, r) {
  if (id !== userId) return;
  const here = getState();
  const s = here.sync;
  const base = !s ? null : s.pending && s.pending.push === r.lastPush ? { ...s.base, ...s.pending.base } : s.base;
  setState({
    ...merge(base, here, r.data),
    user: { username: r.username },
    sync: { userId: id, version: r.version, base: marked(r.data), own: true },
  });
  lastPull = Date.now();
  if ('hasPassword' in r) setStatus({ hasPassword: r.hasPassword, google: r.google, ...(r.renames ? { renames: r.renames } : null) });
}

async function run({ pull, leaving }) {
  const id = userId;
  // (an unconfirmed save has to be checked on before sending another)
  if (pull || !getState().sync || getState().sync.pending) {
    const r = await ask('me');
    if (!r.ok) throw new Error(`load ${r.status}`);
    if (r.id !== id) { if (id === userId) connect(r.id); return; }
    arrive(id, r);
  }
  for (let i = 0; i < 4 && id === userId; i++) {
    const st = getState();
    const patch = changes(st.sync.base, st);
    if (!Object.keys(patch).length) return;
    const push = crypto.randomUUID();
    const base = marked(patch);
    setState((s) => ({ sync: { ...s.sync, pending: { push, base } } }));
    const r = await ask('me', 'PUT', { version: st.sync.version, patch, push }, leaving);
    if (id !== userId) return;
    if (r.ok) {
      setState((s) => ({ sync: { userId: id, version: r.version, base: { ...s.sync.base, ...base }, own: true } }));
      return;
    }
    if (r.status === 401) { connect(null); return; }      // signed out somewhere else
    if (r.status !== 409) throw new Error(`save ${r.status}`);
    arrive(id, r);
  }
}

// Save a moment after something changes. Time played ticks up all game long, so
// that alone only goes up once a minute.
const SLOW = ['playtime', 'days'];
let timer = 0, due = Infinity;
let last = getState();
subscribe(() => {
  const now = getState(), was = last;
  last = now;
  if (!userId || now.sync !== was.sync) return;
  const keys = Object.keys(now).filter((k) => now[k] !== was[k] && k !== 'user');
  if (!keys.length) return;
  const at = Date.now() + (keys.every((k) => SLOW.includes(k)) ? 60000 : 2500);
  if (at >= due) return;
  clearTimeout(timer);
  due = at;
  timer = setTimeout(() => { due = Infinity; sync(); }, at - Date.now());
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sync({ leaving: true });
  else if (!status.ready) start();
  else if (Date.now() - lastPull > 60000) sync({ pull: true });
});
window.addEventListener('online', () => (status.ready ? sync({ pull: true }) : start()));
