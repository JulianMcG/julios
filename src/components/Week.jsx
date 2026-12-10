// Your week, like Screen Time: a bar for each day, built from pictures of what you played.
import { useState } from 'react';
import { motion } from 'motion/react';
import { useGames } from '../data.js';
import { dayKey, useStore } from '../store.js';
import { Squircle } from './ui.jsx';

const H = 132;                                                     // the tallest a bar can be
const STEPS = [5, 10, 15, 30, 60, 120, 180, 240, 360, 720];  // minutes between the lines
const short = (m) => (m >= 60 ? `${m / 60}h` : `${m}m`);
const sum = (o) => Object.values(o).reduce((n, x) => n + x, 0);

// this week, Sunday first
export function thisWeek() {
  const now = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + i);
    return { key: dayKey(d), letter: 'SMTWTFS'[i], name: d.toLocaleDateString('en-US', { weekday: 'long' }), today: i === now.getDay(), later: i > now.getDay() };
  });
}

// `day`: the key of the day picked, or null for the whole week
export default function Week({ day, onDay, duration }) {
  const data = useGames();
  const saved = useStore((s) => s.days);
  const calm = useStore((s) => s.calm);
  const [over, setOver] = useState(null);
  const still = calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const days = thisWeek().map((d) => {
    const played = Object.fromEntries(Object.entries(saved[d.key] || {}).filter(([slug]) => data?.bySlug[slug]));
    return { ...d, played, secs: sum(played) };
  });
  const all = {};
  days.forEach((d) => Object.entries(d.played).forEach(([k, n]) => { all[k] = (all[k] || 0) + n; }));
  const total = sum(all);
  const best = Object.keys(all).sort((a, b) => all[b] - all[a]).slice(0, 4);   // these get their picture; the rest share a gray
  const so = days.filter((d) => !d.later).length;
  const mean = total / so;
  const most = Math.max(...days.map((d) => d.secs)) / 60;
  const step = most === 0 ? 30 : STEPS.find((x) => x * 2 >= most) || 720;
  const y = (secs) => (secs / 60 / (step * 2)) * H;

  const at = days.find((d) => d.key === (over || day));
  const showMean = days.filter((d) => d.secs).length > 1 && y(mean) > 14;

  return (
    <Squircle radius={20} className="w-box">
      <div className="w-head" aria-live="polite">
        <span>{at ? (at.today ? 'Today' : at.name) : 'This week'}</span><b>{duration(at ? at.secs : total)}</b>
      </div>
      <div className="w-chart" style={{ '--h': `${H}px` }} onPointerLeave={() => setOver(null)}>
        {[0, step, step * 2].map((m) => (
          <span key={m} className="w-line" style={{ bottom: y(m * 60) }}>{m > 0 && !(showMean && Math.abs(y(mean) - y(m * 60)) < 15) && <i>{short(m)}</i>}</span>
        ))}
        <div className="w-days">
          {days.map((d, i) => {
            const parts = best.filter((k) => d.played[k]).map((k) => ({ k, secs: d.played[k] })).sort((a, b) => a.secs - b.secs);
            const rest = d.secs - parts.reduce((n, p) => n + p.secs, 0);
            const on = day === d.key;
            return (
              <button key={d.key} type="button" disabled={!d.secs} aria-pressed={on} aria-label={`${d.name}: ${duration(d.secs)}`}
                className={`w-day${d.today ? ' today' : ''}${day && !on ? ' off' : ''}`} onClick={() => onDay(on ? null : d.key)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(d.secs ? d.key : null)}>
                <span className="w-slot">
                  {d.secs > 0 && (
                    <motion.span className="w-rise" style={{ height: Math.max(6, y(d.secs)) }} initial={still ? false : { y: '100%' }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 28, delay: 0.12 + i * 0.035 }}>
                      <Squircle as="span" radius={9} className="w-bar">
                        {rest > 0 && <span className="w-part" style={{ flexGrow: rest }} />}
                        {parts.map((p) => { const g = data.bySlug[p.k]; return <span key={p.k} className="w-part" style={{ flexGrow: p.secs, backgroundColor: g.color?.[1], backgroundImage: g.icon ? `url("${g.icon}")` : undefined }} />; })}
                      </Squircle>
                    </motion.span>
                  )}
                </span>
                <span className="w-letter">{d.letter}</span>
              </button>
            );
          })}
        </div>
        {showMean && <span className="w-line mean" style={{ bottom: y(mean) }}><i>avg</i></span>}
      </div>
    </Squircle>
  );
}
