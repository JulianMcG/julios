// Tabletop, the prototype: matches, invites and the people in them live on this
// device only (localStorage), and the other side's turns are played by the
// computer after a short wait. Nothing here talks to Julio's cloud yet: when this
// is built for real, matches and moves move to the server (see the plan).
import { useSyncExternalStore } from 'react';
import * as checkers from './checkers.js';
import * as seabattle from './seabattle.js';
import * as eights from './eights.js';
import * as chess from './chess.js';
import { toast } from '../components/Toast.jsx';
import { navigate } from '../router.js';
import { entries } from './log.js';
import { play as sound } from './sound.js';

// The six games. `ready`: playable in this prototype.
export const GAMES = [
  { slug: 'checkers', name: 'Checkers', blurb: 'Jump and crown', color: ['#e0443a', '#c8372e'], ready: true },
  { slug: 'sea-battle', name: 'Sea Battle', blurb: 'Find and sink their fleet', color: ['#1f5fd6', '#174cb0'], ready: true },
  { slug: 'chess', name: 'Chess', blurb: 'The classic', color: ['#2e7d5b', '#287052'], ready: true, random: true },
  { slug: 'crazy-eights', name: 'Crazy Eights', blurb: 'Match suits, eights are wild', color: ['#f5a524', '#c97c0c'], ready: true },
  { slug: 'go-fish', name: 'Go Fish', blurb: 'Ask for cards, make sets', color: ['#17a6b7', '#118a99'], ready: false },
  { slug: 'hearts', name: 'Hearts', blurb: 'Four seats, dodge the hearts', color: ['#b9234c', '#8f1a3a'], ready: false },
].map((g) => ({ ...g, icon: `/icons/tabletop/${g.slug}.svg`, categories: [] }));
export const gameBySlug = Object.fromEntries(GAMES.map((g) => [g.slug, g]));

// Pretend friends, wearing real Julio's games as their pictures.
export const PEOPLE = {
  // playing: the Julio's game they're in right now. record: wins–losses against you.
  mia: { name: 'mia', avatar: { game: '2048' }, online: true, playing: 'retro-bowl', record: [6, 4], seen: 0 },
  kai: { name: 'kai', avatar: { game: 'geometry-dash' }, online: true, playing: 'chess', record: [9, 7], seen: 0 },
  ava: { name: 'ava', avatar: { game: 'slope' }, online: true, playing: null, record: [3, 5], seen: 0 },
  leo: { name: 'leo', avatar: { game: 'granny' }, online: false, record: [2, 4], seen: 3 * 3600e3 },
  zoe: { name: 'zoe', avatar: { game: 'bloxorz' }, online: false, record: [1, 1], seen: 26 * 3600e3 },
};
export const FRIENDS = Object.values(PEOPLE);
export const COMPUTER = { name: 'Computer', computer: true };
export const STRANGERS = [
  { name: 'pawnstar', avatar: { game: 'moto-x3m' }, rating: 1012 },
  { name: 'quietknight', avatar: { game: 'chess' }, rating: 987 },
];
export const person = (m) => (m.kind === 'computer' ? COMPUTER : PEOPLE[m.opp] || STRANGERS.find((s) => s.name === m.opp) || { name: m.opp });

// Each game through the same few doors.
const RULES = {
  checkers: { start: checkers.start, winner: checkers.winner, step: (s) => checkers.play(s, checkers.pick(s)) },
  chess: { start: chess.start, winner: chess.winner, step: (s) => chess.play(s, chess.pick(s)) },
  'sea-battle': { start: seabattle.start, winner: seabattle.winner, step: (s) => seabattle.fire(s, seabattle.pick(s)) },
  'crazy-eights': { start: eights.start, winner: eights.winner, step: (s) => eights.turn(s) },
};
export const rules = (slug) => RULES[slug];

// ---------- the store ----------
const KEY = 'julios:tabletop-prototype:v2';
const listeners = new Set();
let state; // loaded below, once seed() has what it needs
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.matches) return s; } catch { /* a fresh one, then */ }
  return seed();
}
function set(update) {
  state = { ...state, ...(typeof update === 'function' ? update(state) : update) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* until the tab closes */ }
  listeners.forEach((l) => l());
}
export const subscribeTabletop = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useTabletop = (select = (s) => s) => useSyncExternalStore(subscribeTabletop, () => select(state));
export const getTabletop = () => state;

const MIN = 60000, HOUR = 60 * MIN;
let n = 0;
const newId = () => `${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

// A few matches already going, so the tab looks lived in.
function seed() {
  const now = Date.now();
  const logs = new Map();
  const played = (slug, plies, mine = true, s = RULES[slug].start()) => {
    const log = [];
    const step = () => { const next = RULES[slug].step(s); log.push(...entries(slug, s, next)); s = next; };
    for (let i = 0; i < plies; i++) step();
    // (land on the right side's turn)
    while ((s.turn === 'a') !== mine && !RULES[slug].winner(s)) step();
    logs.set(s, log);
    return s;
  };
  // a whole game played out, ending the way we want it to
  const finished = (slug, want, base = () => RULES[slug].start()) => {
    for (let tries = 0; tries < 60; tries++) {
      let s = base();
      const log = [];
      for (let i = 0; i < 800 && !RULES[slug].winner(s); i++) { const next = RULES[slug].step(s); log.push(...entries(slug, s, next)); s = next; }
      if (RULES[slug].winner(s) === want) { logs.set(s, log); return s; }
    }
    return { ...base(), done: true };
  };
  const sea = played('sea-battle', 9, true, { ...seabattle.start(), ready: { a: true, b: true } });
  const zoeChess = chess.play(chess.start(), { from: 52, to: 36, double: true });
  logs.set(zoeChess, [{ by: 'me', text: 'e4' }]);
  const match = (game, opp, s, ago, more = {}) => ({ id: newId(), game, opp, kind: 'friend', state: s, status: 'play', updated: now - ago, feed: [], log: logs.get(s) || [], ...more });
  return {
    as: 'member',          // who the prototype shows you as: 'member', 'guest' or 'young'
    matches: [
      match('checkers', 'mia', played('checkers', 8), 4 * MIN, { feed: [{ by: 'them', react: 'nice', at: now - 4 * MIN }] }),
      match('sea-battle', 'kai', sea, 38 * MIN, { feed: [{ by: 'them', text: 'how did you find my flagship', at: now - 40 * MIN }] }),
      match('crazy-eights', 'ava', played('crazy-eights', 0), 2 * HOUR, { feed: [{ by: 'them', text: 'rematch from yesterday. you’re going down', at: now - 2 * HOUR }] }),
      match('chess', 'zoe', zoeChess, 5 * HOUR, { hold: true }),
      match('checkers', 'leo', played('checkers', 12, false), 26 * HOUR, { hold: true }),
      match('checkers', 'ava', finished('checkers', 'a'), 30 * HOUR, { status: 'won' }),
      match('sea-battle', 'mia', finished('sea-battle', 'b', () => ({ ...seabattle.start(), ready: { a: true, b: true } })), 52 * HOUR, { status: 'lost' }),
    ],
    sound: true,
    invites: [
      { id: newId(), game: 'chess', from: 'kai', at: now - 12 * MIN },
      { id: newId(), game: 'sea-battle', from: 'leo', at: now - 3 * HOUR },
    ],
  };
}

state = load();

export const setAs = (as) => set({ as });
export const setSound = (on) => set({ sound: on });
export const reset = () => { clearTimers(); state = seed(); set({}); };

export const whoseTurn = (m) => (m.status !== 'play' ? null : m.game === 'sea-battle' && !m.state.ready.a ? 'me' : m.state.turn === 'a' ? 'me' : 'them');

function finish(m) {
  const w = rules(m.game).winner(m.state);
  if (!w) return m;
  return { ...m, status: w === 'draw' ? 'draw' : w === 'a' ? 'won' : 'lost' };
}

// your move in match `id`: `next` is the game's state after it
export function move(id, next) {
  const m = state.matches.find((x) => x.id === id);
  if (!m) return;
  const after = advance(m, next);
  set((s) => ({ matches: s.matches.map((x) => (x.id === id ? after : x)) }));
  noise(m, after);
  wake(id);
}

// the match after a move: its state, its log, and whether it's over
function advance(m, next) {
  const log = [...(m.log || []), ...entries(m.game, m.state, next)].slice(-200);
  return finish({ ...m, state: next, log, updated: Date.now() });
}

// what the move sounded like, if you're looking at it
function noise(m, after) {
  if (!state.sound || window.location.pathname !== `/tabletop/${m.id}`) return;
  const l = after.state.last || {};
  if (after.status !== 'play') sound(after.status === 'won' ? 'win' : after.status === 'lost' ? 'lose' : 'move');
  else if (m.game === 'sea-battle') sound(l.hit ? 'hit' : l.i != null ? 'splash' : 'move');
  else if (m.game === 'crazy-eights') sound(l.drew ? 'draw' : 'card');
  else if (l.took || l.cap != null) sound('capture');
  else if (m.game === 'chess' && chess.inCheck(after.state)) sound('check');
  else sound('move');
}

export function say(id, entry) {
  set((s) => ({ matches: s.matches.map((m) => (m.id === id ? { ...m, feed: [...m.feed, { ...entry, at: Date.now() }].slice(-60) } : m)) }));
  if (entry.by === 'me' && entry.react) answerBack(id);
}
export const setMatch = (id, patch) => set((s) => ({ matches: s.matches.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));

export function start(game, opp, kind) {
  const s = rules(game).start();
  if (game === 'sea-battle') s.ready = { a: false, b: true };
  const m = { id: newId(), game, opp, kind, state: s, status: 'play', updated: Date.now(), feed: [], log: [], ...(kind === 'random' ? { chatOff: true } : null) };
  if (kind === 'friend') m.feed.push({ by: 'system', text: `Invite sent to ${opp}. You can make the first move.`, at: Date.now() });
  if (kind === 'random') m.feed.push({ by: 'system', text: `Matched with ${opp}. Chat is off until one of you turns it on.`, at: Date.now() });
  set((st) => ({ matches: [m, ...st.matches] }));
  return m.id;
}

export function accept(inviteId) {
  const inv = state.invites.find((i) => i.id === inviteId);
  if (!inv) return null;
  const id = start(inv.game, inv.from, 'friend');
  set((s) => ({
    invites: s.invites.filter((i) => i.id !== inviteId),
    matches: s.matches.map((m) => (m.id === id ? { ...m, feed: [{ by: 'system', text: `You joined ${inv.from}’s match.`, at: Date.now() }] } : m)),
  }));
  return id;
}
export const decline = (inviteId) => set((s) => ({ invites: s.invites.filter((i) => i.id !== inviteId) }));

export function resign(id) {
  set((s) => ({ matches: s.matches.map((m) => (m.id === id ? { ...m, status: 'lost', resigned: true, updated: Date.now() } : m)) }));
}

export function rematch(id) {
  const m = state.matches.find((x) => x.id === id);
  return m ? start(m.game, m.opp, m.kind) : null;
}

// ---------- the other side ----------
// The computer answers in a moment. A pretend friend "comes back" a few seconds
// later, as if they'd seen the notification, and you get a toast.
const timers = new Map();
function clearTimers() { timers.forEach((t) => clearTimeout(t)); timers.clear(); }

function wake(id) {
  const m = state.matches.find((x) => x.id === id);
  if (!m || m.hold || whoseTurn(m) !== 'them' || timers.has(id)) return;
  const first = m.kind === 'computer' ? 700 : m.kind === 'random' ? 3000 : 4500;
  const go = (wait) => timers.set(id, setTimeout(() => {
    timers.delete(id);
    const now = state.matches.find((x) => x.id === id);
    if (!now || whoseTurn(now) !== 'them') return;
    const next = advance(now, rules(now.game).step(now.state));
    set((s) => ({ matches: s.matches.map((x) => (x.id === id ? next : x)) }));
    noise(now, next);
    if (whoseTurn(next) === 'them') return go(next.game === 'sea-battle' ? 650 : 500);
    if (now.kind !== 'computer') heard(next);
  }, wait));
  go(first);
}

// a toast, unless you're already looking at that match
function heard(m) {
  if (window.location.pathname === `/tabletop/${m.id}`) return;
  const p = person(m), g = gameBySlug[m.game];
  const note = m.status === 'lost' ? `Won at ${g.name}` : m.status === 'won' ? `Lost at ${g.name}. You win!` : `Played their turn in ${g.name}`;
  toast(null, p.name, { note, face: p, game: g, long: true, onClick: () => navigate(`/tabletop/${m.id}`) });
}

const BACK = ['nice', 'gg', 'whoa', 'oops', 'gl'];
function answerBack(id) {
  const m = state.matches.find((x) => x.id === id);
  if (!m || m.hold || Math.random() < 0.4) return;
  setTimeout(() => say(id, { by: 'them', react: BACK[Math.floor(Math.random() * BACK.length)] }), 1800 + Math.random() * 1500);
}

// (whatever was waiting on them when the page loaded carries on)
state.matches.forEach((m) => wake(m.id));

// ---------- chat ----------
// Quick chat for everyone (a few set phrases, like Game Center's); typed chat
// only for signed-in players 13 and up, and only with friends.
export const REACTIONS = [
  { id: 'hi', text: 'Hey!' },
  { id: 'gl', text: 'Good luck' },
  { id: 'nice', text: 'Nice move' },
  { id: 'whoa', text: 'Didn’t see that coming' },
  { id: 'oops', text: 'Oops' },
  { id: 'gg', text: 'Good game' },
];
// A stand-in for the real filter, which would run on the server before a message is sent.
const BLOCKED = ['stupid', 'idiot', 'loser', 'hate you', 'shut up', 'snap', 'insta', 'discord', 'phone', 'address'];
export const filtered = (text) => BLOCKED.some((w) => text.toLowerCase().includes(w)) || /\d{3}[\s.-]?\d{3}[\s.-]?\d{4}/.test(text) || /https?:|www\./i.test(text);

// friends-only leaderboard (made up, apart from your own wins here)
export function board(s = state) {
  const won = s.matches.filter((m) => m.status === 'won' && m.kind !== 'computer').length;
  return [
    { name: 'kai', person: PEOPLE.kai, wins: 23 },
    { name: 'mia', person: PEOPLE.mia, wins: 17 },
    { name: 'You', you: true, wins: 11 + won },
    { name: 'ava', person: PEOPLE.ava, wins: 9 },
    { name: 'leo', person: PEOPLE.leo, wins: 4 },
  ].sort((a, b) => b.wins - a.wins);
}

export function ago(t) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
