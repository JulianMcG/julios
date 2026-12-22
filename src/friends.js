// Friends: who they are, who's on and what they're playing. While you're signed in
// this tells the cloud you're here every half minute, and hears about them back.
import { useSyncExternalStore } from 'react';
import { ask, getAccount, onAccount } from './account.js';
import { getState, subscribe } from './store.js';
import { loadGames } from './data.js';
import { toast } from './components/Toast.jsx';
import { DEMO } from './demo.js';

// A friend's toast, clicked: the bell on screen opens where you can act on it. `page`:
// their page in your panel; otherwise the notifications list (Accept, Play).
export const OPEN_FRIEND = 'julios:open-friend';
export const openFriend = (name, page) => () => window.dispatchEvent(new CustomEvent(OPEN_FRIEND, { detail: { name, page } }));

const NONE = { ready: false, friends: [], incoming: [], outgoing: [], notices: [], blocked: [] };
let state = NONE;
const listeners = new Set();
const set = (s) => { state = s; listeners.forEach((l) => l()); };
export const useFriends = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);

const EVERY = 30000, WATCHING = 8000;
let me = null;             // whose friends these are
let playing = null;        // the game you're in
let watching = 0;          // how many places are showing friends right now
let timer = 0, sent = 0, heard = 0;

// { do: … } -> '' if it worked, or what went wrong
async function call(body, keepalive = false) {
  const who = me, n = ++sent;
  if (!who) return 'Sign in first.';
  try {
    const r = await ask('friends', 'POST', body, keepalive);
    // (an answer that took so long a newer one beat it here is old news)
    if (who === me && r.friends && n > heard) { heard = n; news(r); }
    return r.ok ? '' : r.error || 'Something went wrong. Try again.';
  } catch { return 'Couldn’t reach Julio’s. Try again.'; }
}
const act = (what) => (name, more) => call({ do: what, name, ...more });
export const addFriend = act('add'), accept = act('accept'), removeFriend = act('remove'), block = act('block'), unblock = act('unblock');
// Someone's page: { profile } or { error }. Pointing at them fetches it ahead of time.
const pages = new Map();      // name -> { at, page (a promise), got }
export const knownProfile = (name) => pages.get(name)?.got || null;
export function getProfile(name, fresh = 5000) {
  const had = pages.get(name);
  if (had && Date.now() - had.at < fresh) return had.page;
  const now = { at: Date.now(), got: had?.got };
  now.page = ask('friends', 'POST', { do: 'profile', name }).catch(() => ({ error: 'Couldn’t reach Julio’s. Try again.' })).then((r) => { if (r.profile) now.got = r; return r; });
  pages.set(name, now);
  return now.page;
}
// who has this username? { found } (nobody's null) or { error }
export const lookUp = (name) => (DEMO ? Promise.resolve({ error: 'The demo account can’t add friends.' }) : ask('friends', 'POST', { do: 'look', name }).then((r) => (r.error ? { error: r.error } : { found: r.found })).catch(() => ({ error: 'Couldn’t reach Julio’s. Try again.' })));
export const invite = (name) => call({ do: 'invite', name, game: playing });
// requests you've already looked at
const OLD = 'julios-seen-requests';
let old = new Set();
try { old = new Set(JSON.parse(localStorage.getItem(OLD))); } catch { /* none, then */ }
export const unseen = (s) => s.incoming.filter((p) => !old.has(p.name)).length + s.notices.filter((n) => !n.read).length;
export const markSeen = () => {
  if (state.incoming.some((p) => !old.has(p.name))) {
    old = new Set(state.incoming.map((p) => p.name));      // (if they take it back and ask again, that's new)
    try { localStorage.setItem(OLD, JSON.stringify([...old])); } catch { /* until you close the tab */ }
    set({ ...state });
  }
  if (state.notices.some((n) => !n.read)) { set({ ...state, notices: state.notices.map((n) => ({ ...n, read: true })) }); call({ do: 'seen' }); }
};
export const clearNotices = () => { set({ ...state, notices: [] }); return call({ do: 'clear' }); };
export const clearNotice = (id) => { set({ ...state, notices: state.notices.filter((n) => n.id !== id) }); return call({ do: 'clear', id }); };
export const nowPlaying = () => playing;

let lastBeat = 0;
function beat(leaving = false) {
  clearTimeout(timer);
  if (!me || DEMO) return;
  lastBeat = Date.now();
  const { showOnline, showPlaying } = getState();
  call({ do: 'beat', game: showPlaying ? playing : null, hidden: !showOnline, leaving }, leaving);
  if (!document.hidden && !leaving) timer = setTimeout(beat, watching ? WATCHING : EVERY);
}
// (a few changes at once are only worth saying once)
const soon = (ms = 800) => { clearTimeout(timer); if (me) timer = setTimeout(beat, ms); };

export function setPlaying(slug) {
  if (slug === playing) return;
  playing = slug;
  soon();
}
// somewhere is showing friends: keep it fresher
export function watch() {
  watching++;
  // (several opening at once, or just after one, share the one that just went)
  if (Date.now() - lastBeat > 1500) beat();
  else { clearTimeout(timer); if (me && !document.hidden) timer = setTimeout(beat, WATCHING); }
  return () => { watching--; };
}

// What's new gets a toast. (Not on the first look: that's everything.)
async function news({ friends, incoming, outgoing, notices, blocked }) {
  const was = state;
  // (nothing new: nothing is drawn again, so whatever's moving on screen carries on smoothly)
  if (was.ready && JSON.stringify([friends, incoming, outgoing, notices, blocked]) === JSON.stringify([was.friends, was.incoming, was.outgoing, was.notices, was.blocked])) return;
  set({ ready: true, friends, incoming, outgoing, notices, blocked });
  if (!was.ready || document.hidden) return;
  const knew = new Set(was.notices.map((n) => n.id));
  const fresh = notices.find((n) => !n.read && !knew.has(n.id));
  const asked = incoming.find((p) => !was.incoming.some((x) => x.name === p.name));
  const on = friends.find((p) => p.online && was.friends.some((x) => x.name === p.name && !x.online));
  const joined = playing && friends.find((p) => p.online && p.game === playing && !was.friends.some((x) => x.name === p.name && x.game === playing));
  const say = (p, note, game, look, page = true) => toast(null, p.name, { note, game, face: p, long: true, look, onClick: openFriend(p.name, page) });
  if (fresh?.kind === 'invite') {
    const game = (await loadGames()).bySlug[fresh.game];
    if (game) say(fresh, `Invited you to ${game.name}`, game, '', false);
  } else if (asked) say(asked, 'Wants to be friends', null, '', false);
  else if (joined) {
    const game = (await loadGames()).bySlug[joined.game];
    if (game) say(joined, `Is playing ${game.name} with you`, game);
  }
  else if (fresh) say(fresh, 'Is now your friend');
  else if (on) say(on, 'Is online', null, 'online');
}

// signed in, out, or as someone else
let cfg = '';
function check() {
  const { id } = getAccount(), s = getState();
  const now = id && s.user?.username ? id : null;
  if (now !== me) {
    me = now;
    pages.clear();
    heard = sent;
    clearTimeout(timer);
    // (the demo account: nobody, ever)
    set(me && DEMO ? { ...NONE, ready: true } : NONE);
    if (me) beat();
  }
  const next = `${s.showOnline}${s.showPlaying}`;
  if (cfg && cfg !== next) soon();
  cfg = next;
}
onAccount(check);
subscribe(check);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else beat(); });
window.addEventListener('pagehide', () => beat(true));
window.addEventListener('pageshow', (e) => { if (e.persisted) beat(); });
check();
