// Your week: a tower for each day, as tall as you played, built from the games you
// played: the one you played most on top. Point at one (or tap it) to hear about that day.
import { useState } from 'react';
import { motion } from 'motion/react';
import { useGames } from '../data.js';
import { dayKey, useStore } from '../store.js';
import { IconImg } from './GameCard.jsx';
import { Squircle } from './ui.jsx';

const TALL = 132;      // the busiest day's tower
const CORNERS = { topLeft: 10, topRight: 10, bottomRight: 0, bottomLeft: 0 };
const sum = (o) => Object.values(o).reduce((n, x) => n + x, 0);
const short = (secs) => {
  const m = Math.round(secs / 60), h = Math.floor(m / 60);
  return secs < 60 ? '<1m' : !h ? `${m}m` : h > 9 || !(m % 60) ? `${h}h` : `${h}h ${m % 60}m`;
};
// the livelier of a game's two colours
const strength = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return Math.max(...c) - Math.min(...c) + Math.max(...c) / 3; };
const bright = (colors = []) => [...colors].sort((a, b) => strength(b) - strength(a))[0];

// the days of this week, Sunday first (or of a week before: `ago`)
export function thisWeek(ago = 0) {
  const now = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + i - ago * 7);
    return { key: dayKey(d), letter: 'SMTWTFS'[i], name: d.toLocaleDateString('en-US', { weekday: 'long' }), today: !ago && i === now.getDay(), later: !ago && i > now.getDay() };
  });
}

// `day`: the key of the day picked, or null for the whole week
export default function Week({ day, onDay, duration }) {
  const data = useGames();
  const saved = useStore((s) => s.days);
  const calm = useStore((s) => s.calm);
  const [over, setOver] = useState(null);
  const still = calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const read = (d) => {
    const played = Object.entries(saved[d.key] || {}).filter(([slug]) => data?.bySlug[slug]);
    return { ...d, played, secs: played.reduce((n, x) => n + x[1], 0) };
  };
  const favorite = (played) => data?.bySlug[[...played].sort((a, b) => b[1] - a[1])[0]?.[0]];
  const days = thisWeek().map(read);
  const all = {};
  days.forEach((d) => d.played.forEach(([k, n]) => { all[k] = (all[k] || 0) + n; }));
  const total = sum(all), most = Math.max(...days.map((d) => d.secs));
  // last week, up to the same day
  const so = days.filter((d) => !d.later).length;
  const before = thisWeek(1).map(read).slice(0, so).reduce((n, d) => n + d.secs, 0);

  const at = days.find((d) => d.key === (over || day));
  const game = favorite(at ? at.played : Object.entries(all));
  const gap = Math.abs(total - before);
  const about = at || !before
    ? <>{at ? (at.today ? 'Today' : at.name) : 'This week'}{game && <>, mostly <b>{game.name}</b></>}</>
    : gap < 60 ? 'This week, about the same as last week'
      : <>This week, {total > before ? 'up' : 'down'} <b>{duration(gap)}</b> from last</>;

  return (
    <div className="w-week">
      <div className="w-say" aria-live="polite">
        <p>{duration(at ? at.secs : total)}</p>
        <span>{about}</span>
      </div>
      <div className={`w-days${at ? ' some' : ''}`} onPointerLeave={() => setOver(null)}>
        {days.map((d, i) => {
          const tall = Math.max(16, (d.secs / most) * TALL);
          const games = [...d.played].sort((a, b) => b[1] - a[1]);
          // games too short to see share a gray block at the bottom
          const seen = games.filter(([, n], at) => !at || (n / d.secs) * tall >= 7);
          const rest = d.secs - seen.reduce((n, x) => n + x[1], 0);
          return (
            <button key={d.key} type="button" disabled={!d.secs} aria-pressed={day === d.key} aria-label={`${d.name}: ${duration(d.secs)}`}
              className={`w-day${d.today ? ' today' : ''}${d.later ? ' later' : ''}${at?.key === d.key ? ' at' : ''}`} onClick={() => onDay(day === d.key ? null : d.key)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(d.secs ? d.key : null)}>
              {d.secs > 0 ? (
                <motion.span className="w-tower" initial={still ? false : { scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 19, delay: 0.1 + i * 0.045, opacity: { duration: 0.1, delay: 0.1 + i * 0.045 } }}>
                  <span className="w-time">{short(d.secs)}</span>
                  <Squircle as="span" radius={CORNERS} className="w-build" border="#ffffff" borderOpacity={0.1} style={{ height: tall }}>
                    {seen.map(([slug, n]) => {
                      const g = data.bySlug[slug];
                      return <span key={slug} className="w-part" title={g.name} style={{ flexGrow: n, '--c': bright(g.color) }}>{g.icon && (n / d.secs) * tall >= 14 && <span className={`w-cap${(n / d.secs) * tall > 46 ? ' fade' : ''}`}><IconImg game={g} /></span>}</span>;
                    })}
                    {rest > 0 && <span className="w-part" style={{ flexGrow: rest, '--c': '#8a8b93' }} />}
                  </Squircle>
                </motion.span>
              ) : <span className="w-none" />}
              <span className="w-letter">{d.letter}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
