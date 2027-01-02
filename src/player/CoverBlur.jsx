import { useLayoutEffect, useRef, useState } from 'react';

// The soft glow of the game's picture behind the icon while a game loads: its
// banner when it has one, else its icon.
//
// It looks like a big CSS blur (blur(70px) over the whole frame), but it's drawn
// once into a tiny canvas that the browser simply stretches: a live blur that
// size had to be worked out again on every frame of the opening motion (the
// frame's clip changes each frame), which is what made it stutter.
const W = 48;                                  // the canvas is only this wide
const FILTER = 'blur(1.3px) saturate(1.2)';    // (the same 70px blur, at this size)

// painted once per picture and kept, so opening the same game again is instant
const painted = new Map();     // src -> promise of its canvas
const ready = new Map();       // src -> its canvas, once painted

function paint(src) {
  if (!painted.has(src)) {
    painted.set(src, new Promise((done, fail) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const h = Math.max(1, Math.round((W * img.naturalHeight) / img.naturalWidth));
        const c = document.createElement('canvas');
        c.width = W; c.height = h;
        const g = c.getContext('2d');
        if ('filter' in g) g.filter = FILTER;
        g.drawImage(img, 0, 0, W, h);
        ready.set(src, c);
        done(c);
      };
      img.onerror = () => { painted.delete(src); fail(new Error('no picture')); };
      img.src = src;
    }));
  }
  return painted.get(src);
}

export default function CoverBlur({ game }) {
  const ref = useRef(null);
  // already painted (opened before): there from the first frame; else it fades in when ready
  const [look, setLook] = useState(() => (ready.has(game.banner || game.icon) ? 'on' : ''));
  useLayoutEffect(() => {
    let live = true;
    const draw = (c, late) => {
      const el = ref.current;
      if (!live || !el) return;
      el.width = c.width; el.height = c.height;
      el.getContext('2d').drawImage(c, 0, 0);
      setLook(late ? 'on fade' : 'on');
    };
    const pics = [game.banner, game.icon].filter(Boolean);
    if (pics[0] && ready.has(pics[0])) { draw(ready.get(pics[0]), false); return () => { live = false; }; }
    const next = (k) => { if (k < pics.length) paint(pics[k]).then((c) => draw(c, true), () => next(k + 1)); };
    next(0);
    return () => { live = false; };
  }, [game.banner, game.icon]);
  return <canvas ref={ref} className={`cover-blur ${look}`} aria-hidden="true" />;
}
