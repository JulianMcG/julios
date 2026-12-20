// Shared building blocks: squircle shapes, icons, avatar.
import { forwardRef, useId, useRef } from 'react';
import { useSmoothCorners } from '@lisse/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { CheckmarkBadge01Icon } from '@hugeicons/core-free-icons';
import { useGames } from '../data.js';
import { useStore } from '../store.js';
import { VERIFIED } from '../names.js';

// Every rounded corner in the app goes through Lisse (iOS-style squircles).
// The hook clips the element itself (no wrapper box). Automatic outlines are off;
// pass `border` to draw a hairline that follows the squircle. `radius` can also be
// one for each corner: { topLeft, topRight, bottomRight, bottomLeft }.
export const Squircle = forwardRef(function Squircle({ radius = 12, smoothing = 0.6, border, borderOpacity = 1, as: Tag = 'div', ...rest }, outer) {
  const ref = useRef(null);
  const corners = typeof radius === 'number' ? { radius, smoothing } : Object.fromEntries(Object.entries(radius).map(([k, n]) => [k, { radius: n, smoothing }]));
  useSmoothCorners(ref, corners, {
    autoEffects: false,
    effects: border ? { innerBorder: { width: 1, color: border, opacity: borderOpacity } } : undefined,
  });
  const setRef = (el) => {
    ref.current = el;
    if (typeof outer === 'function') outer(el);
    else if (outer) outer.current = el;
  };
  return <Tag ref={setRef} {...rest} />;
});

export function Icon({ icon, size = 20, stroke = 1.8, ...rest }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={stroke} color="currentColor" {...rest} />;
}

// A filled icon, for a button that's on (like the selected tab in the sidebar).
// Hugeicons' solid set isn't in the free package, so these are drawn from the
// free outlines (see src/player/glyphs.js). `solid` parts are filled out to the
// outline's own outer edge (filled and stroked at the same width), so the filled
// icon is exactly the size of its outline; `line` parts stay lines; `cut` parts
// are cut out of the solid ones, so whatever is behind shows through.
export function Glyph({ shape, size = 20, stroke = 1.8, ...rest }) {
  const id = useId();
  const draw = (parts, look) => parts?.map(([Tag, a], i) => {
    // (the outline's own colours and widths give way to ours; `w` sets a part's own width)
    const { key: _k, stroke: _s, strokeWidth: _sw, fill, w, ...attrs } = a;
    return <Tag key={`${look}${i}`} {...attrs} {...LOOKS[look](w ?? stroke, fill)} />;
  });
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <mask id={id} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
        {draw(shape.solid, 'solid')}{draw(shape.line, 'line')}{draw(shape.cut, 'cut')}
      </mask>
      <rect x="-2" y="-2" width="28" height="28" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  );
}
const ROUND = { strokeLinecap: 'round', strokeLinejoin: 'round' };
const LOOKS = {
  solid: (w) => ({ fill: '#fff', stroke: '#fff', strokeWidth: w, ...ROUND }),
  line: (w) => ({ fill: 'none', stroke: '#fff', strokeWidth: w, ...ROUND }),
  // a cut is a line by default, or a hole when it says fill
  cut: (w, fill) => ({ fill: fill ? '#000' : 'none', stroke: '#000', strokeWidth: fill ? 0 : w, ...ROUND }),
};

// Someone's username, with a blue check if they're verified.
const CHECK = CheckmarkBadge01Icon.map(([tag, a], i) => [tag, { ...a, ...(i ? { stroke: '#fff', strokeWidth: 2.2 } : { stroke: 'none', strokeWidth: 0, fill: '#0a84ff' }) }]);
const verified = (name) => VERIFIED.includes(name?.toLowerCase());
const Check = ({ name }) => verified(name) && <HugeiconsIcon icon={CHECK} size="1em" role="img" aria-label="Verified" />;
export function Name({ name }) {
  if (!verified(name)) return name;
  return <span className="name"><span>{name}</span><Check name={name} /></span>;
}

// Decode the logo once at startup and keep that decoded copy alive, so a fresh
// logo (like the one in the player bar) is never blank for its first frames.
const LOGO_SRC = '/logo.png';
if (typeof window !== 'undefined') {
  const keep = new Image();
  keep.src = LOGO_SRC;
  keep.decode?.().catch(() => {});
  window.__julioLogo = keep;
}

// Just the trash-can character from the logo, for the sidebar: the same image
// file, shown through a window around the character (x 671–859, y 28–402).
const MARK = { x: 671, y: 28, w: 188, h: 374, iw: 1600, ih: 428 };
export function LogoMark({ height = 52 }) {
  const s = height / MARK.h;
  return (
    <span className="logo-mark" style={{ display: 'block', position: 'relative', overflow: 'hidden', width: MARK.w * s, height }}>
      <img src={LOGO_SRC} alt="Julio's" decoding="sync" draggable={false}
        style={{ position: 'absolute', left: -MARK.x * s, top: -MARK.y * s, width: MARK.iw * s, height: MARK.ih * s, maxWidth: 'none' }} />
    </span>
  );
}

export function Logo({ height = 40, light = false, ...rest }) {
  // decoding="sync": draw it in the same frame it appears, never a blank frame first
  // A set width (not 'auto'): a fresh logo whose picture isn't ready yet would
  // measure 0 wide, and the bar's opening animation would start it too far right.
  const width = (height * MARK.iw) / MARK.ih;
  return <img src={light ? '/logo-dark.png' : LOGO_SRC} alt="Julio's" decoding="sync" style={{ height, width, maxWidth: 'none', display: 'block' }} draggable={false} {...rest} />;
}

// Your profile picture, with the same faint edge as the game thumbnails.
export function Avatar({ size = 44 }) {
  const avatar = useStore((x) => x.avatar);
  const own = useStore((x) => x.ownAvatar);
  return <AvatarImg avatar={avatar} own={own} size={size} />;
}
export function AvatarImg({ avatar, own, size }) {
  const data = useGames();
  const game = avatar?.game ? data?.bySlug[avatar.game] : null;
  // (nothing for the moment before the games are known, rather than the wrong picture)
  const src = avatar?.own && own ? own : avatar?.game ? (data ? game?.icon || '/avatars/default.webp' : null) : '/avatars/default.webp';
  return (
    <span className="avatar" style={{ width: size, height: size, ...(game?.color ? { background: game.color[1] } : null) }}>
      {src && <img src={src} alt="" decoding="sync" draggable={false} />}
    </span>
  );
}
