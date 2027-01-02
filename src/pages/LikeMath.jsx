// /like-math (previews only): the like animation with its construction drawn over it. The two
// drops and the point they're pinned on, how far each swings and which is in front, the gap cut
// round the heart, and every piece of confetti's path. One small heart at its size in the menu,
// one big, and a switch for the wireframe (which also slows it down so the lines can be followed).
import { useEffect, useState } from 'react';
import { Squircle } from '../components/ui.jsx';
import { DROP, HEART, MIRROR, PINK, REACH, Svg, TIP, TwinDrops, confettiColor, piecePos, poseTransform, poses, sc, Halves } from '../components/TwinDrops.jsx';

const LENGTH = 1.3;
const TOP = [17, 8.69];   // the centre of the right drop's round top (the left one mirrors it)

// the wireframe, drawn in the heart's own 24 x 24 units; `u` is one screen pixel in those units,
// so lines stay one pixel and dashes keep their size at any scale
function wireframe(size, labels) {
  const u = 24 / size;
  const line = (o = 0.4) => ({ fill: 'none', stroke: `rgb(var(--ink) / ${o})`, strokeWidth: u, strokeLinecap: 'round' });
  const dash = (a = 3, b = 3) => ({ strokeDasharray: `${a * u} ${b * u}` });
  const text = { fontSize: 11 * u, fill: 'rgb(var(--ink) / 0.55)', fontFamily: 'inherit', letterSpacing: 0.02 * 11 * u };

  function Under({ t, turn, grow, set, edge, hue }) {
    const grid = [];
    for (let i = 0; i <= 24; i += 2) {
      grid.push(<line key={`v${i}`} x1={i} y1={0} x2={i} y2={24} {...line(i === 12 ? 0.16 : 0.06)} />);
      grid.push(<line key={`h${i}`} x1={0} y1={i} x2={24} y2={i} {...line(i === 12 ? 0.16 : 0.06)} />);
    }
    return (
      <g>
        {grid}
        {/* the gap cut round the heart, so the confetti never touches it */}
        <g transform={sc(grow, TIP[0], TIP[1])} style={{ color: 'rgb(var(--ink) / 0.1)' }}>
          <Halves turn={turn} fill="currentColor" edge={edge + 3.2} />
        </g>
        {/* each piece's path from the tap until it's faded out, and the way it was launched */}
        {t < LENGTH && set.map((p, i) => {
          const pts = [];
          for (let s = 0; s <= p.life + 1e-6; s += 0.025) pts.push(piecePos(p, s).map((v) => v.toFixed(2)).join(','));
          const [x0, y0] = piecePos(p, 0);
          const v = Math.hypot(p.vx, p.vy), c = confettiColor(hue, i, p.seed);
          return (
            <g key={i} opacity={p.back ? 0.45 : 0.8}>
              <polyline points={pts.join(' ')} fill="none" stroke={c} strokeWidth={u} {...dash(2, 3)} />
              <line x1={x0} y1={y0} x2={x0 + (p.vx / v) * 5} y2={y0 + (p.vy / v) * 5} stroke={c} strokeWidth={u * 1.5} strokeLinecap="round" />
            </g>
          );
        })}
      </g>
    );
  }

  function Over({ t, turn, grow }) {
    const halves = poses(turn);
    const front = halves[halves.length - 1];
    const deg = Math.round(((turn * 180) / Math.PI) % 360);
    return (
      <g>
        <g transform={sc(grow, TIP[0], TIP[1])}>
          {/* the path the tops swing on: a circle round the point, reach 12.8 */}
          <path d={`M${TIP[0] - REACH} ${TIP[1]} A${REACH} ${REACH} 0 0 1 ${TIP[0] + REACH} ${TIP[1]}`} {...line(0.18)} {...dash(2, 4)} />
          {/* the tops go round on this ellipse, seen from the front: that's the turn */}
          <ellipse cx={12} cy={TOP[1]} rx={5} ry={1.5} {...line(0.22)} {...dash(2, 3)} />
          {halves.map((h) => (
            <g key={h.side} transform={poseTransform(h)}>
              <g transform={h.side < 0 ? MIRROR : undefined}>
                <path d={DROP} {...line(h === front ? 0.85 : 0.4)} {...(h === front ? {} : dash(3, 2))} />
                <line x1={TIP[0]} y1={TIP[1]} x2={TOP[0]} y2={TOP[1]} {...line(0.35)} />
                <circle cx={TOP[0]} cy={TOP[1]} r={2.2 * u} fill="rgb(var(--ink) / 0.8)" />
              </g>
            </g>
          ))}
          {halves.map((h) => (
            <circle key={h.side} cx={12 + 5 * h.c} cy={TOP[1] - 1.5 * h.z} r={2.5 * u} fill={h === front ? PINK : 'rgb(var(--ink) / 0.5)'} />
          ))}
          {/* the point both drops are pinned on */}
          <circle cx={TIP[0]} cy={TIP[1]} r={4 * u} fill="none" stroke={PINK} strokeWidth={1.5 * u} />
          <line x1={TIP[0] - 7 * u} y1={TIP[1]} x2={TIP[0] + 7 * u} y2={TIP[1]} stroke={PINK} strokeWidth={u} />
          <line x1={TIP[0]} y1={TIP[1] - 7 * u} x2={TIP[0]} y2={TIP[1] + 7 * u} stroke={PINK} strokeWidth={u} />
        </g>
        {labels && (
          <g style={text}>
            <text x={-21} y={-19}>{`t ${Math.min(t, LENGTH).toFixed(2)} s`}</text>
            <text x={-21} y={-19 + 16 * u}>{`turn ${deg}°`}</text>
            <text x={-21} y={-19 + 32 * u}>{`size ×${grow.toFixed(2)}`}</text>
            <text x={-21} y={-19 + 48 * u}>{`front half ×${(1 + 0.1 * front.z).toFixed(2)}`}</text>
            <text x={TIP[0] + 9 * u} y={TIP[1] + 14 * u}>pivot</text>
          </g>
        )}
      </g>
    );
  }
  return { Under, Over };
}

const Outline = ({ size, edge }) => (
  <Svg size={size}><path d={HEART} fill="none" stroke="currentColor" strokeWidth={Math.max(edge, 36 / size)} strokeLinejoin="round" /></Svg>
);

function Heart({ on, run, size, edge, math, k, wire }) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (!on || !run) return undefined;
    const id = setTimeout(() => setDone(run), LENGTH * k * 1000 + 60);
    return () => clearTimeout(id);
  }, [on, run, k]);
  if (!on) return <Outline size={size} edge={edge} />;
  const playing = run && done !== run;
  if (playing) return <TwinDrops key={`${run}${math}`} size={size} k={k} edge={edge} wire={math ? wire : null} />;
  // at rest: the plain heart, or with the wireframe, the same drawing held long after it stopped
  return math ? <TwinDrops key="rest" size={size} edge={edge} wire={wire} at={3} /> : (
    <Svg size={size}><path d={HEART} fill={PINK} stroke={edge ? PINK : undefined} strokeWidth={edge || undefined} strokeLinejoin="round" /></Svg>
  );
}

const SMALL = wireframe(18, false);
const BIG = wireframe(200, true);

export default function LikeMath() {
  const [math, setMath] = useState(true);
  const [on, setOn] = useState(false);
  const [run, setRun] = useState(0);
  const k = math ? 3 : 1;
  const tap = () => { setOn((v) => !v); setRun((r) => r + 1); };
  return (
    <main className="ll lm">
      <header className="ll-head">
        <h1>Like button, wireframe</h1>
        <p>Twin Drops as it is in the game menu. Tap either heart; with the math on it plays at a third of the speed.</p>
        <label className="lm-switch">
          <input type="checkbox" role="switch" checked={math} onChange={(e) => setMath(e.target.checked)} />
          <span className="lm-track" aria-hidden="true"><span /></span>
          Show the math
        </label>
      </header>
      <Squircle radius={28} className="lm-stage">
        <div className="lm-small">
          <button type="button" className={`ll-btn${on ? ' on' : ''}`} onClick={tap} aria-label={on ? 'Unlike (small)' : 'Like (small)'}>
            <Heart on={on} run={run} size={18} edge={2} math={math} k={k} wire={SMALL} />
          </button>
          <span>18 px, as in the menu</span>
        </div>
        <div className="lm-big">
          <button type="button" className={`lm-big-btn${on ? ' on' : ''}`} onClick={tap} aria-label={on ? 'Unlike (big)' : 'Like (big)'}>
            <Heart on={on} run={run} size={200} edge={0} math={math} k={k} wire={BIG} />
          </button>
        </div>
        {math && (
          <ul className="lm-key">
            <li><i className="lm-k-drop" />The two drops, the front one solid</li>
            <li><i className="lm-k-pivot" />The point they're pinned on</li>
            <li><i className="lm-k-swing" />How the tops swing round</li>
            <li><i className="lm-k-gap" />The gap that keeps confetti off the heart</li>
            <li><i className="lm-k-path" />Each piece's path and launch</li>
          </ul>
        )}
      </Squircle>
    </main>
  );
}
