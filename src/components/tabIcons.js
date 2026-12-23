// The panel's tab icons (Hugeicons: user-02, user-group-02, palette, id-card,
// universal-access-circle), each with a filled look for when its tab is selected.
// Hugeicons' solid set isn't in the free package, so the filled ones are drawn from
// the free outlines: the shape filled, and its inside details cut out of it (drawn in
// the highlight's own colour, which is the only thing they're ever seen over).
import { IdCardIcon, PaletteIcon, UniversalAccessCircleIcon, User02Icon, UserGroup02Icon } from '@hugeicons/core-free-icons';

const FILL = { fill: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' };
const CUT = { style: { stroke: 'var(--surface-2)', strokeWidth: 1.7 } };
const fill = (icon, keep = () => true) => icon.filter(([, a], i) => keep(a, i)).map(([tag, a]) => [tag, { ...a, ...FILL }]);
// (`solid`: the keys of closed shapes cut out whole, like a head, not just traced)
const cut = (icon, pick, width, solid = []) => icon.filter(([, a], i) => pick(a, i)).map(([tag, a]) => [tag, { ...a, key: `cut${a.key}`, style: { ...CUT.style, ...(width ? { strokeWidth: width } : null), ...(solid.includes(a.key) ? { fill: 'var(--surface-2)' } : null) } }]);

export const TAB_ICONS = {
  you: { icon: User02Icon, on: fill(User02Icon) },
  // the one in front filled; the two behind stay as lines
  friends: { icon: UserGroup02Icon, on: [...UserGroup02Icon.filter(([, a]) => !['4', '5'].includes(a.key)), ...fill(UserGroup02Icon, (a) => ['4', '5'].includes(a.key))] },
  look: { icon: PaletteIcon, on: [...fill(PaletteIcon, (a) => a.key === '0'), ...cut(PaletteIcon, (a) => a.key !== '0', 2.2)] },
  privacy: { icon: IdCardIcon, on: [...fill(IdCardIcon, (a) => a.key === '4'), ...cut(IdCardIcon, (a) => a.key !== '4', 0, ['3'])] },
  access: { icon: UniversalAccessCircleIcon, on: [...fill(UniversalAccessCircleIcon, (a) => a.key === '0'), ...cut(UniversalAccessCircleIcon, (a) => a.key !== '0')] },
};
