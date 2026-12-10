// How this device's copy and the cloud's copy become one. Each is compared with
// `base`, the copy they last agreed on, so a change made on either side survives.

// what follows you between devices (the cloud refuses anything else)
export const SAVED = ['history', 'favorites', 'playtime', 'days', 'lastPlayed', 'tastes', 'shown', 'shownOn', 'navPosition', 'ambient',
  'banner', 'avatar', 'ownBanner', 'ownAvatar', 'theme', 'remember', 'bigText', 'contrast', 'calm', 'whoAdds', 'showOnline', 'showPlaying'];

// (the database keeps an object's keys in its own order, so order doesn't count)
const tidy = (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
const same = (a, b) => JSON.stringify(a, tidy) === JSON.stringify(b, tidy);

// pictures are kept in `base` as a short mark, not twice over
export function mark(v) {
  if (typeof v !== 'string' || v.length < 500) return v;
  let h = 0;
  for (let i = 0; i < v.length; i++) h = (h * 31 + v.charCodeAt(i)) | 0;
  return `#${v.length}:${h}`;
}
export const marked = (data) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, mark(v)]));

// seconds add up: what's in the cloud, plus what was played here since
function times(base = {}, here = {}, there = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(here), ...Object.keys(there)])) {
    if (k in base && (!(k in here) || !(k in there))) continue;     // cleared on one side
    const n = (there[k] || 0) + (here[k] || 0) - (base[k] || 0);
    if (n > 0) out[k] = n;
  }
  return out;
}
const days = (base = {}, here = {}, there = {}) => Object.fromEntries(
  [...new Set([...Object.keys(here), ...Object.keys(there)])]
    .filter((k) => !(k in base && (!(k in here) || !(k in there))))
    .map((k) => [k, times(base[k], here[k], there[k])]));
function latest(base = {}, here = {}, there = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(here), ...Object.keys(there)])) {
    if (k in base && (!(k in here) || !(k in there))) continue;
    out[k] = Math.max(here[k] || 0, there[k] || 0);
  }
  return out;
}
// what's on both lists or newly on either; gone if either side took it off
function list(base = [], here = [], there = []) {
  const keep = (x) => !base.includes(x) || (here.includes(x) && there.includes(x));
  return [...new Set([...here, ...there])].filter(keep);
}

// `base` is null the first time this device meets the account: things you've
// played add together, and the account's own settings win.
export function merge(base, here, there) {
  const b = base || {};
  const out = {};
  for (const k of SAVED) {
    if (!(k in there)) { out[k] = here[k]; continue; }
    out[k] = !base || same(mark(here[k]), b[k]) ? there[k] : here[k];
  }
  out.playtime = times(b.playtime, here.playtime, there.playtime);
  out.days = days(b.days, here.days, there.days);
  out.lastPlayed = latest(b.lastPlayed, here.lastPlayed, there.lastPlayed);
  out.favorites = list(b.favorites, here.favorites, there.favorites);
  out.tastes = list(b.tastes, here.tastes, there.tastes);
  out.history = list(b.history, here.history, there.history)
    .sort((x, y) => (out.lastPlayed[y] || 0) - (out.lastPlayed[x] || 0)).slice(0, 40);
  return out;
}

// what's different here from `base`, to send up
export function changes(base, here) {
  return Object.fromEntries(SAVED.filter((k) => here[k] !== undefined && !same(mark(here[k]), base?.[k])).map((k) => [k, here[k]]));
}
