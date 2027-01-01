// Preview builds only: a small bar for trying the ... menu's designs (a, b, c) on real
// games. The pick is kept in this browser, so it stays as you move between games.
// Live builds never show it (__MENU_LAB__ is false there, see vite.config.js) and use
// LIVE_DESIGN.
import { useSyncExternalStore } from 'react';
import { GlidePills } from '../components/PillGlide.jsx';
import { Squircle } from '../components/ui.jsx';

export const LIVE_DESIGN = 'a';
export const MENU_LAB = typeof __MENU_LAB__ !== 'undefined' && __MENU_LAB__;
export const DESIGNS = [
  ['a', 'A', 'List'],
  ['b', 'B', 'Tiles'],
  ['c', 'C', 'Cover'],
];
const KEY = 'julios-menu-design';
const heard = new Set();
const read = () => {
  if (!MENU_LAB) return LIVE_DESIGN;
  try { const v = localStorage.getItem(KEY); return DESIGNS.some(([d]) => d === v) ? v : LIVE_DESIGN; } catch { return LIVE_DESIGN; }
};
let now = read();
const pick = (v) => { now = v; try { localStorage.setItem(KEY, v); } catch { /* kept for this visit */ } heard.forEach((l) => l()); };
export const useMenuDesign = () => useSyncExternalStore((l) => { heard.add(l); return () => heard.delete(l); }, () => now);

export function DesignBar({ onPick }) {
  const design = useMenuDesign();
  if (!MENU_LAB) return null;
  const note = DESIGNS.find(([d]) => d === design)?.[2];
  return (
    <Squircle radius={24} className="md-bar" border="#202228" role="group" aria-label="Menu design (preview only)">
      <span className="md-name lbl">Menu</span>
      <GlidePills layout="md-pick" label="Menu design" value={design} radius={18} fill={14}
        options={DESIGNS.map(([d, l]) => [d, l])} onChange={(v) => { pick(v); onPick?.(); }} />
      <span className="md-note lbl">{note}</span>
    </Squircle>
  );
}
