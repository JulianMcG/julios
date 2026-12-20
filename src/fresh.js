// New and Updated on game cards. A game shows New for a couple of days after it's
// added, and Updated for a couple of days after its code changes, unless it's
// already New. The dates are in games.json: `added` and `updated`, set when the
// dev panel publishes (api/_publish.js). Games from the site's launch have none.
// A game marked `beta` in games.json shows Beta instead, for as long as it's marked.
export const FRESH_DAYS = 2;
const DAY = 86_400_000;

export function freshness(game, now = Date.now()) {
  const within = (iso) => {
    const t = iso ? Date.parse(iso) : NaN;
    return t <= now && now - t < FRESH_DAYS * DAY;
  };
  if (game.beta) return 'beta';
  if (within(game.added)) return 'new';
  if (within(game.updated)) return 'updated';
  return null;
}

// Explore's New row (and its See all page): the games added since the last Explore
// period began (Explore changes every two days, so that's the two days before this
// period plus this period so far), newest first. It only shows when two or more
// came in (NEW_ENOUGH). Games from
// the site's launch have no `added`, so they never show here.
export const NEW_ENOUGH = 2;
const PERIOD_DAYS = 2;   // (the same as explore.js)
export function newest(data, now = Date.now()) {
  const since = (Math.floor(now / DAY / PERIOD_DAYS) - 1) * PERIOD_DAYS * DAY;
  const when = (g) => (g.added ? Date.parse(g.added) : NaN);
  return data.games
    .filter((g) => { const t = when(g); return t >= since && t <= now; })
    .sort((a, b) => when(b) - when(a));
}

// The tab's colours, made from the icon's own: color[0] is the average of the top
// half of the icon (the dev panel's readIcon), which is where the tab sits. Worked
// out in OKLCH so the hue stays the icon's. Deep shows in dark mode, Light in light.
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function oklch(hex) {
  const [r, g, b] = hexToRgb(hex).map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return [Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI];
}

function rgb(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
}

// that lightness and hue, with as much of the chroma as the screen can show
function fit(L, C, H) {
  let lo = 0, hi = C;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (rgb(L, mid, H).every((v) => v >= -0.0005 && v <= 1.0005)) lo = mid; else hi = mid;
  }
  return `#${rgb(L, lo, H).map((v) => Math.round(Math.min(1, Math.max(0, toGam(Math.max(0, v)))) * 255).toString(16).padStart(2, '0')).join('')}`;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const made = new Map();
export function tabColors(hex = '#2c2d35') {
  if (!made.has(hex)) {
    const [C, H] = oklch(hex);
    made.set(hex, {
      '--fresh-deep': fit(0.3, clamp(C * 0.9, 0.025, 0.1), H),
      '--fresh-deep-word': fit(0.93, clamp(C * 0.5, 0.02, 0.07), H),
      '--fresh-light': fit(0.955, clamp(C * 0.35, 0.015, 0.045), H),
      '--fresh-light-word': fit(0.4, clamp(C * 1.1, 0.04, 0.15), H),
    });
  }
  return made.get(hex);
}

// a dark shade of a colour, for words over a pale wash of it (Featured cards in light mode)
export function accentInk(hex = '#2c2d35') {
  const [C, H] = oklch(hex);
  return fit(0.3, C < 0.02 ? C : clamp(C * 1.2, 0.05, 0.13), H);   // (a grey stays grey)
}
