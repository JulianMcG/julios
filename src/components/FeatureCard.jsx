import { memo, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { PlayIcon } from '@hugeicons/core-free-icons';
import { Thumb } from './GameCard.jsx';
import { Icon, Squircle } from './ui.jsx';
import { useLight } from '../theme.js';
import { label } from '../data.js';
import { accentInk, tabColors } from '../fresh.js';

// The card with a game's picture behind its words: Explore's Featured cards, and the
// Most played cards at the top of a See all page.
// The game's picture fills the card: its banner, or its icon blown up. In the bottom-left
// corner: "Featured today", a line about it, then its icon, its name with its genres
// under it, and Play. Behind the words, only on the selected card, a light progressive
// fade rises from the corner, its strength from the picture itself.
export const FlowPanel = memo(function FlowPanel({ game: g, onPlay, live, words, kicker = 'Featured today', thumb, className = '' }) {
  const panel = useRef(null);
  const [c0, c1] = g.color || ['#25262d', '#1a1a20'];
  const { dark, ...fade } = useFade(g.banner || g.icon, g.color);
  // the game icons' hairline: 10% white on dark, 5% black on light (as --icon-stroke)
  const light = useLight();
  const desc = g.description ? shortDesc(g.description) : '';
  const genres = (g.categories || []).filter((c) => c !== 'trending').slice(0, 2).map(label).join(' · ');
  return (
    <Squircle ref={panel} radius={14} className={`flow-panel fc${g.banner ? ' wide' : ''}${dark ? ' dark' : ''}${className ? ` ${className}` : ''}`} border={light ? "#000000" : "#ffffff"} borderOpacity={light ? 0.05 : 0.1}
      style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c0} 100%)`, ...fade }}>
      <img src={g.banner || g.icon} alt="" className="flow-bg" decoding="async" draggable={false} />
      <div className="fc-fade" aria-hidden="true" />
      {/* (the words fade on their own layer as the card moves aside: an opacity straight on
          it, not a CSS variable, which made the whole card restyle on every frame) */}
      <motion.div className="fc-copy" style={{ opacity: words }}>
        <div className="fc-kicker lbl">{kicker}</div>
        {desc && <p className="fc-desc">{desc}</p>}
        <div className={`fc-row${genres ? "" : " solo"}`}>
          <Thumb game={g} size={thumb || (window.innerWidth <= 760 ? 52 : 64)} />
          <div className="fc-names">
            <h2 className="fc-title">{g.name}</h2>
            {genres && <div className="fc-genres">{genres}</div>}
          </div>
          <Squircle as="button" radius={20} className="btn-play fc-play" tabIndex={live ? 0 : -1}
            onClick={(e) => { e.stopPropagation(); onPlay(g.slug, panel.current); }}>
            <Icon icon={PlayIcon} size={16} stroke={0} fill="currentColor" /> <span className="lbl">Play</span>
          </Squircle>
        </div>
      </motion.div>
    </Squircle>
  );
});

// the first sentence or two, without the stray source links some descriptions carry
export function shortDesc(text = '') {
  const clean = text.replace(/\s*\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  const parts = clean.match(/.+?[.!?]+(?=\s|$)/g) || [clean];
  let out = parts[0].trim();
  if (out.length < 60 && parts[1]) out += ` ${parts[1].trim()}`;
  return out;
}

// How bright and how busy a picture is behind the words (its bottom-left two thirds),
// measured once per picture on a tiny canvas. The card sets its fade from it: stronger
// over pale or busy pictures, lighter over dark, calm ones.
const tones = new Map();
function pictureTone(src) {
  if (!tones.has(src)) {
    tones.set(src, new Promise((done) => {
      const img = new Image();
      img.onload = () => {
        try {
          const w = 48, h = 27, c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, w, h);
          const top = Math.round(h * 0.4);
          const px = ctx.getImageData(0, top, Math.round(w * 0.72), h - top).data;
          // brightness and spread, and the picture's own colour there: its main hue (the
          // strongest band of hues, weighted by how colourful each pixel is, so grey and
          // near-white pixels count for little)
          let sum = 0, sq = 0, n = 0, cw = 0, dim = 0; const lums = [];
          const bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);   // weight, cos, sin, saturation
          for (let i = 0; i < px.length; i += 4) {
            const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
            const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            sum += l; sq += l * l; n++; if (l < 0.22) dim++; lums.push(l);
            const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min;
            if (c < 0.04) continue;
            let h = max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
            h = (h * 60 + 360) % 360;
            const bin = bins[Math.floor(h / 15) % 24], rad = (h * Math.PI) / 180;
            bin[0] += c; bin[1] += Math.cos(rad) * c; bin[2] += Math.sin(rad) * c; bin[3] += (c / (1 - Math.abs(max + min - 1))) * c;
            cw += c;
          }
          const mean = sum / n, busy = Math.sqrt(Math.max(0, sq / n - mean * mean));
          let hue = null, sat = 0;
          if (cw) {
            const near = (k) => [-1, 0, 1].map((j) => bins[(k + j + 24) % 24]);
            let best = 0, top = -1;
            for (let k = 0; k < 24; k++) { const w = near(k).reduce((t, x) => t + x[0], 0); if (w > top) { top = w; best = k; } }
            const sel = near(best);
            hue = ((Math.atan2(sel.reduce((t, x) => t + x[2], 0), sel.reduce((t, x) => t + x[1], 0)) * 180) / Math.PI + 360) % 360;
            // (how colourful the picture is there overall: a mostly grey one stays nearly grey)
            sat = (sel.reduce((t, x) => t + x[3], 0) / top) * Math.min(1, cw / n / 0.12);
          }
          lums.sort((a, b) => a - b);
          const pct = (q) => lums[Math.min(n - 1, Math.floor(q * n))];
          // (lo, hi: the darkest and brightest spots behind the words, which are what the words
          // have to stand out against, more than the average)
          done({ mean, busy, hue, sat, dim: dim / n, lo: pct(0.1), hi: pct(0.9) });   // (dim: the share of the corner that is near-dark)
        } catch { done(null); }
      };
      img.onerror = () => done(null);
      img.src = src;
    }));
  }
  return tones.get(src);
}
const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// The fade's colour from the game's icon colours, deepened and given a little more colour,
// so that multiplied over the picture it tints and deepens it instead of greying it. Used
// until the banner itself has been measured.
function deepAccent(colors = []) {
  const hsl = colors.map((hex) => {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s];
  }).filter(([h, s]) => !Number.isNaN(h) && !Number.isNaN(s));
  if (!hsl.length) return [228, 0.3, 0.22];
  const [h, s] = hsl.sort((a, b) => b[1] - a[1])[0];   // the more colourful of the two
  return [Math.round(h), s < 0.06 ? s : clampTo(s * 1.5, 0.35, 0.7), 0.26];
}
// a colour in #rrggbb from hue, saturation and lightness (0-360, 0-1, 0-1)
function hslHex(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return `#${[0, 8, 4].map((n) => Math.round(f(n) * 255).toString(16).padStart(2, '0')).join('')}`;
}
// part way from one colour to another (to calm the dark-mode fade toward near-black)
const mixHex = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const withAlpha = (hex, a) => `${hex}${Math.round(clampTo(a, 0, 1) * 255).toString(16).padStart(2, '0')}`;

// The fade's colours, like the New / Updated / Beta labels: in dark mode the picture's
// own colour deepened (multiplied in, so it tints instead of greying) with white words;
// in light mode a pale wash of that colour with the words in a dark shade of it, unless the
// picture is really dark, where the dark look stays.
function useFade(src, colors) {
  const [tone, setTone] = useState(null);
  useEffect(() => { let on = true; pictureTone(src).then((t) => { if (on) setTone(t); }); return () => { on = false; }; }, [src]);
  // the accent comes from the banner itself, behind the words (the icon's colours only until
  // the banner has been measured)
  const [h, s] = tone && tone.hue != null
    ? [Math.round(tone.hue), tone.sat < 0.03 ? tone.sat : clampTo(tone.sat * 1.5, 0.35, 0.7)]
    : deepAccent(colors);
  const base = hslHex(h, s, 0.5), c = tabColors(base);
  const deep = c['--fresh-deep'], paleTone = c['--fresh-light'], ink = accentInk(base), play = c['--fresh-light-word'];
  const calm = mixHex(deep, '#121317', 0.45);   // (dark mode: the accent, toned down)
  // How much fade the words need. Dark mode (white words): more over a paler or busier
  // picture, and over a pale one it also holds strong further out, across all the words.
  // Light mode (dark words): enough that the darkest spots behind the words come up to a
  // light enough level, a little more for a busy picture, held out further the more it needs.
  const mean = tone ? tone.mean : 0.5, busy = tone ? tone.busy : 0.15, lo = tone ? tone.lo : 0.3;
  const pale = clampTo((mean - 0.35) / 0.35, 0, 1);
  const fade = tone ? clampTo(0.5 + 0.6 * (mean - 0.2) + 0.5 * busy, 0.5, 0.86) : 0.66;
  const wash = clampTo((0.78 - lo) / Math.max(0.05, 0.92 - lo) + 0.2 * busy, 0.45, 0.88);
  const reachD = `${Math.round(50 + 20 * pale)}%`, reachL = `${Math.round(50 + (18 * (wash - 0.45)) / 0.43)}%`;
  return {
    '--tint-0': withAlpha(calm, fade), '--tint-1': withAlpha(calm, fade * (0.72 + 0.2 * pale)), '--reach-d': reachD,
    '--wash-0': withAlpha(paleTone, wash), '--wash-1': withAlpha(paleTone, wash * 0.85), '--reach-l': reachL,
    '--fc-ink': ink, '--fc-ink-2': withAlpha(ink, 0.88), '--fc-play': play,
    // a really dark picture keeps the dark fade and white words in light mode too
    dark: !!tone && (tone.mean < 0.3 || tone.dim > 0.45),
  };
}

