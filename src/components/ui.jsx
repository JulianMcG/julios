// Shared building blocks: squircle shapes, icons, avatar.
import { forwardRef, useRef } from 'react';
import { useSmoothCorners } from '@lisse/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { CheckmarkBadge01Icon } from '@hugeicons/core-free-icons';
import { christmasLogo, useGames } from '../data.js';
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
// (through New Year's Eve 2026 it's the Christmas logo: a hat, snow and lights, on the
// same 1600 × 428 canvas with the letters in the same place)
const XMAS = christmasLogo();
const LOGO_SRC = XMAS ? '/logo-xmas.png' : '/logo.png';
const LOGO_DARK = XMAS ? '/logo-xmas-dark.png' : '/logo-dark.png';
if (typeof window !== 'undefined') {
  const keep = new Image();
  keep.src = LOGO_SRC;
  keep.decode?.().catch(() => {});
  window.__julioLogo = keep;
}

// Just the trash-can character from the logo, for the sidebar: the same image
// file, shown through a window around the character (x 671–859, y 28–402).
const MARK = { x: 671, y: 28, w: 188, h: 374, iw: 1600, ih: 428 };
// (the Christmas one has its own picture of just the character, hat and all)
const XMAS_MARK = { src: '/logo-xmas-mark.png', w: 215, h: 396 };
export function LogoMark({ height = 52 }) {
  if (XMAS) {
    return (
      <span className="logo-mark" style={{ display: 'block', width: (XMAS_MARK.w * height) / XMAS_MARK.h, height }}>
        <img src={XMAS_MARK.src} alt="Julio's" decoding="sync" draggable={false} style={{ display: 'block', width: '100%', height: '100%', maxWidth: 'none' }} />
      </span>
    );
  }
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
  return <img src={light ? LOGO_DARK : LOGO_SRC} alt="Julio's" decoding="sync" style={{ height, width, maxWidth: 'none', display: 'block' }} draggable={false} {...rest} />;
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
