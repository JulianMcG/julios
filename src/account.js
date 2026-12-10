// Signing in (Clerk) and keeping your things in the cloud (Neon, through /api).
// With no Clerk key set, all of this is off and everything stays on the device.
import { useSyncExternalStore } from 'react';
import { changes, marked, merge } from './merge.js';
import { forget, getState, setState, subscribe } from './store.js';

export const CLERK_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '';
export const cloud = !!CLERK_KEY;

// `clerk` and `getToken` come from Account.jsx once Clerk is up
let clerk = null, getToken = null, userId = null;
let status = { ready: false, loaded: false };    // Clerk is up; your things have arrived
const listeners = new Set();
const setStatus = (s) => { status = { ...status, ...s }; listeners.forEach((l) => l()); };
export const useAccount = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => status);

export const openSignUp = () => clerk?.openSignUp();
export const openSignIn = () => clerk?.openSignIn();
export const manage = () => clerk?.openUserProfile();
export async function leave() {
  await sync();      // anything not saved yet goes up first
  await clerk?.signOut({ redirectUrl: window.location.pathname.startsWith('/play/') ? window.location.pathname : '/explore' });
}

async function ask(path, method = 'GET', body, keepalive = false) {
  const token = await getToken();
  const text = body && JSON.stringify(body);
  const res = await fetch(`/api/${path}`, {
    method, body: text, keepalive: keepalive && (text?.length || 0) < 60000,
    headers: { authorization: `Bearer ${token}`, ...(text ? { 'content-type': 'application/json' } : {}) },
  });
  return { status: res.status, ok: res.ok, ...(await res.json()) };
}

// '' if it worked, or what's wrong with the name
export async function claimName(username) {
  const id = userId;
  try {
    const r = await ask('username', 'PUT', { username });
    if (!r.ok) return r.error;
    if (id === userId) setState({ user: { username: r.username } });
    return '';
  } catch { return 'Couldn’t reach Julio’s. Try again.'; }
}

// Clerk says who's signed in (id, or null)
export function connect(c, tokens, id) {
  clerk = c; getToken = tokens;
  const changed = id !== userId;
  userId = id;
  const had = getState().sync;
  // signed out, or someone else signed in: the last person's things don't stay behind
  if (had && had.userId !== id) forget();
  if (!id) {
    if (getState().user) setState({ user: null });
  } else if (!getState().user) setState({ user: { username: null } });
  if (changed || !status.ready) setStatus({ ready: true, loaded: false });
  if (id && changed) sync({ pull: true });
}

/* ---------- syncing ---------- */
// getState().sync: { userId, version, base, pending }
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
    sync: { userId: id, version: r.version, base: marked(r.data) },
  });
  lastPull = Date.now();
}

async function run({ pull, leaving }) {
  const id = userId;
  if (pull || !getState().sync) {
    const r = await ask('me');
    if (!r.ok) throw new Error(`load ${r.status}`);
    arrive(id, r);
    if (id === userId) setStatus({ loaded: true });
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
      setState((s) => ({ sync: { userId: id, version: r.version, base: { ...s.sync.base, ...base } } }));
      return;
    }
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
  else if (Date.now() - lastPull > 60000) sync({ pull: true });
});
window.addEventListener('online', () => sync({ pull: true }));
