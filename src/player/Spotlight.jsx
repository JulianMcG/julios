import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Thumb, iconRadius } from '../components/GameCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { SearchIcon } from '../components/Nav.jsx';
import { search, useGames } from '../data.js';

const MAX = 8;

const FIELD = 56;           // the field's height
const RADIUS = FIELD / 2;   // a Lisse pill until results open under it
const INSET = 6;            // the list's padding
const THUMB = 28;           // the game icons
const ROW = 44;             // a row's height
const PAD = (ROW - THUMB) / 2;               // the icon sits the same distance from a row's top, bottom and left
const ROW_RADIUS = iconRadius(THUMB) + PAD;  // so a row's highlight is concentric with its icon
const LAST_RADIUS = RADIUS - INSET;          // and the last row's bottom corners with the pill
// the return key, drawn like the other icons: shown on a game picked with the arrow keys
const EnterIcon = [['path', { key: '0', d: 'M19 5V10C19 12.2091 17.2091 14 15 14H5M9 10L5 14L9 18', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: '1.5' }]];
const lastRow = { topLeft: ROW_RADIUS, topRight: ROW_RADIUS, bottomRight: LAST_RADIUS, bottomLeft: LAST_RADIUS };

// Quick search over the game: a plain pill, "Search for games" with the icon on the
// left, and a short list that opens under it as you type. Enter plays the chosen
// game; Cmd or Ctrl and Enter (or Enter with no match) goes to the full search page.
export default function Spotlight({ current, glow, tint, onPick, onSearchPage, onClose }) {
  const data = useGames();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [byKeys, setByKeys] = useState(false);   // the last pick came from the arrow keys
  const input = useRef(null);
  const list = useRef(null);

  const query = q.trim();
  const results = useMemo(() => {
    if (!data || !query) return [];
    return search(data, query).filter((g) => g.slug !== current).slice(0, MAX);
  }, [data, query, current]);
  const picked = results[sel];
  const open = Boolean(query);

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => {   // keep the chosen row in view when moving with the keys
    list.current?.querySelector('.spotlight-item.on')?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  const toPage = () => onSearchPage(q);
  const onKey = (e) => {
    // keep these keys to the search (Escape would otherwise close the game too)
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
    if (e.target !== input.current) return;      // (Enter on a button presses that button)
    if (e.key === 'ArrowDown') { e.preventDefault(); setByKeys(true); setSel((s) => Math.min(s + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setByKeys(true); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (e.metaKey || e.ctrlKey || !picked) toPage();
      else onPick(picked.slug);
    }
  };

  return (
    <motion.div
      className="spotlight-scrim"
      exit={{}}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={onKey}
    >
      <motion.div
        className="spotlight-wrap"
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1, ease: 'easeIn' } }}
        transition={{ type: 'spring', stiffness: 700, damping: 38, opacity: { duration: 0.08 } }}
      >
        <div className="spotlight-shadow" style={{ borderRadius: RADIUS }} aria-hidden="true" />
        {/* a bright hairline just outside the pill, added to whatever's behind it (plus-lighter),
            so the pill's edge stays clear over dark and busy games alike */}
        <Squircle radius={RADIUS} className={`spotlight${open ? ' open' : ''}`} border="#ffffff" borderOpacity={0.07} ring={{ color: '#ffffff', opacity: 0.22 }} role="dialog" aria-label="Search games">
          {/* ambient mode: the game's colours, blurred a long way and faint, so the pill only
              takes on a little of the game's colour */}
          {glow && tint && (
            <motion.div className="spotlight-tint" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 0.13 }} transition={{ duration: 0.4 }}
              style={{ '--c0': tint[0], '--c1': tint[1] || tint[0] }} />
          )}
          <div className="spotlight-body">
            <div className="spotlight-field" style={{ height: FIELD }}>
              <Icon icon={SearchIcon} size={18} stroke={2} />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search for games"
                aria-label="Search for games"
                spellCheck={false}
              />
            </div>

            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  className="spotlight-drop"
                  initial={{ height: 0 }}
                  animate={{ height: 'auto' }}
                  exit={{ height: 0 }}
                  transition={{ duration: 0.16, ease: [0.25, 0.8, 0.25, 1] }}
                >
                  <div className="spotlight-list" role="listbox" ref={list} style={{ padding: INSET, '--row': `${ROW}px`, '--pad': `${PAD}px` }}>
                    {!results.length && <div className="spotlight-section lbl">No games found</div>}
                    {results.map((g, i) => (
                      <Squircle as="button" radius={i === results.length - 1 ? lastRow : ROW_RADIUS}
                        key={g.slug}
                        type="button"
                        role="option"
                        aria-selected={i === sel}
                        className={`spotlight-item${i === sel ? ' on' : ''}`}
                        onPointerMove={() => { setSel(i); setByKeys(false); }}
                        onClick={() => onPick(g.slug)}
                      >
                        <Thumb game={g} size={THUMB} />
                        <span className="spotlight-name lbl">{g.name}</span>
                        {byKeys && i === sel && <Icon icon={EnterIcon} size={16} stroke={1.8} className="spotlight-enter" aria-label="Enter" />}
                      </Squircle>
                    ))}
                    {!results.length && (
                      <Squircle as="button" radius={lastRow} type="button" className="spotlight-item on" onClick={toPage}>
                        <span className="spotlight-name lbl">Search everything for “{query}”</span>
                      </Squircle>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

          </div>
        </Squircle>
      </motion.div>
    </motion.div>
  );
}
