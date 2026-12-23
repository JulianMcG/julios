// The panel's tab icons (Hugeicons: user-02, user-group-02, palette, id-card,
// universal-access-circle), each with a filled look for when its tab is selected.
// Hugeicons' solid set isn't in the free package, so the filled ones are drawn from
// the free outlines: the shape filled, and its inside details cut out of it (drawn in
// the highlight's own colour, which is the only thing they're ever seen over).
import { IdCardIcon, PaletteIcon, UniversalAccessCircleIcon, User02Icon, UserGroup02Icon } from '@hugeicons/core-free-icons';

const LINE = 1.8;                         // the line every icon in the panel is drawn with (Icon's own)
const BG = 'var(--surface-2)';            // the highlight's colour: what a cut-out shows
const FILL = { fill: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' };
const fill = (icon, keep = () => true) => icon.filter(([, a], i) => keep(a, i)).map(([tag, a]) => [tag, { ...a, ...FILL }]);
// (`solid`: the keys of closed shapes cut out whole, like a head, not just traced)
const cut = (icon, pick, width = 1.7, solid = []) => icon.filter(([, a], i) => pick(a, i)).map(([tag, a]) => [tag, { ...a, key: `cut${a.key}`, style: { stroke: BG, strokeWidth: width, ...(solid.includes(a.key) ? { fill: BG } : null) } }]);

// ---- ID card: Hugeicons' own, with its little person's body filled in. Its shoulders
// are an open curve; closed along the bottom, they fill as one shape. ----
const body = (a) => ({ ...a, d: `${a.d}Z`, fill: 'currentColor' });
const idCard = IdCardIcon.map(([tag, a]) => [tag, a.key === '2' ? body(a) : a]);
const idCardOn = [
  ...fill(IdCardIcon, (a) => a.key === '4'),
  // the lines cut out, and the person cut out whole: head and body, at the outline's own size
  ...cut(IdCardIcon, (a) => a.key !== '4', 1.7, ['3']).map(([tag, a]) => [tag, a.key === 'cut2' ? { ...a, d: `${a.d}Z`, style: { ...a.style, fill: BG, strokeWidth: LINE } } : a.key === 'cut3' ? { ...a, style: { ...a.style, strokeWidth: LINE } } : a]),
];

// ---- Friends: all three filled. The two behind are drawn whole, then a ring in the
// highlight's colour around the one in front keeps a gap between them. ----
const HALO = { stroke: BG, fill: BG, strokeWidth: LINE + 2.6 };
const back = [
  ['circle', { key: 'bh0', cx: '7.5', cy: '6', r: '2.5' }],
  ['circle', { key: 'bh1', cx: '16.5', cy: '6', r: '2.5' }],
  ['path', { key: 'bb0', d: 'M3.37512 16.5C2.61573 16.5 2.00012 15.8588 2.00012 15.0677C2.00012 13.4585 3.66656 11.8492 6.50012 11.5402C7.6 11.5 8.6 12 9.2 12.8L9.2 16.5Z' }],
  ['path', { key: 'bb1', d: 'M20.6249 16.4995C21.3843 16.4995 21.9999 15.8582 21.9999 15.0672C21.9999 13.458 20.3335 11.8488 17.5001 11.5397C16.4 11.5 15.4 12 14.8 12.8L14.8 16.5Z' }],
].map(([tag, a]) => [tag, { ...a, stroke: 'currentColor', strokeWidth: '1.5', ...FILL }]);
const front = UserGroup02Icon.filter(([, a]) => ['4', '5'].includes(a.key));
const friendsOn = [
  ...back,
  ...front.map(([tag, a]) => [tag, { ...a, key: `halo${a.key}`, style: HALO }]),
  ...fill(front),
];

export const TAB_ICONS = {
  you: { icon: User02Icon, on: fill(User02Icon) },
  friends: { icon: UserGroup02Icon, on: friendsOn },
  look: { icon: PaletteIcon, on: [...fill(PaletteIcon, (a) => a.key === '0'), ...cut(PaletteIcon, (a) => a.key !== '0', 2.2)] },
  privacy: { icon: idCard, on: idCardOn },
  access: { icon: UniversalAccessCircleIcon, on: [...fill(UniversalAccessCircleIcon, (a) => a.key === '0'), ...cut(UniversalAccessCircleIcon, (a) => a.key !== '0')] },
};
