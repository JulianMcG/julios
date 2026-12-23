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

// ---- ID card: Hugeicons' own, with a line closing the person's shoulders along the bottom
// so it matches the filled one. Selected, the card fills and its little person
// is cut out whole, its shoulders (an open curve) closed along the bottom into one shape. ----
const idCardOn = [
  ...fill(IdCardIcon, (a) => a.key === '4'),
  // the lines cut out, and the person cut out whole: head and body, at the outline's own size
  ...cut(IdCardIcon, (a) => a.key !== '4', 1.7, ['3']).map(([tag, a]) => [tag, a.key === 'cut2' ? { ...a, d: `${a.d}Z`, style: { ...a.style, fill: BG, strokeWidth: LINE } } : a.key === 'cut3' ? { ...a, style: { ...a.style, strokeWidth: LINE } } : a]),
];

const idCard = IdCardIcon.map(([tag, a]) => [tag, a.key === '2' ? { ...a, d: `${a.d}Z` } : a]);

// ---- Friends: all three filled. The two behind are drawn whole, then a ring in the
// highlight's colour around the one in front keeps a gap between them. ----
const HALO = { stroke: BG, fill: BG, strokeWidth: LINE + 3.6 };
const back = [
  ['circle', { key: 'bh0', cx: '7.2', cy: '6', r: '2.75' }],
  ['circle', { key: 'bh1', cx: '16.8', cy: '6', r: '2.75' }],
  ['path', { key: 'bb0', d: 'M3.2 16.6C2.45 16.6 1.8 15.95 1.8 15.1C1.8 13.35 3.6 11.6 6.6 11.3C8 11.2 9.2 11.8 9.9 12.8L9.9 16.6Z' }],
  ['path', { key: 'bb1', d: 'M20.8 16.6C21.55 16.6 22.2 15.95 22.2 15.1C22.2 13.35 20.4 11.6 17.4 11.3C16 11.2 14.8 11.8 14.1 12.8L14.1 16.6Z' }],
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
