import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Thumb, iconRadius } from '../components/GameCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { SearchIcon } from '../components/Nav.jsx';
import { search, useGames } from '../data.js';
import { handOff } from '../searchHandoff.js';
import { pickedFromSearch } from '../searched.js';
import { focusSoon } from '../focusSoon.js';

const MAX = 8;

const FIELD = 56;           // the field's height
const RADIUS = FIELD / 2;   // a Lisse pill until results open under it
const INSET = 6;            // the list's padding
const THUMB = 28;           // the game icons
const ROW = 44;             // a row's height
const PAD = (ROW - THUMB) / 2;               // the icon sits the same distance from a row's top, bottom and left
const ROW_RADIUS = iconRadius(THUMB) + PAD;  // so a row's highlight is concentric with its icon
const LAST_RADIUS = RADIUS - INSET;          // and the last row's bottom corners with the pill
// the return key, drawn like the other icons: shown on the game Enter would play
export const EnterIcon = [['path', { key: '0', d: 'M19 5V10C19 12.2091 17.2091 14 15 14H5M9 10L5 14L9 18', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: '1.5' }]];
const lastRow = { topLeft: ROW_RADIUS, topRight: ROW_RADIUS, bottomRight: LAST_RADIUS, bottomLeft: LAST_RADIUS };

// Quick search over the game: a plain pill, "Search for games" with the icon on the
// left, and a short list that opens under it as you type. Enter plays the chosen
// game; Cmd or Ctrl and Enter (or Enter with no match) goes to the full search page.
export default function Spotlight({ current, glow, onPick, onSearchPage, onClose }) {
  const data = useGames();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef(null);
  const list = useRef(null);

  const query = q.trim();
  const results = useMemo(() => {
    if (!data || !query) return [];
    return search(data, query).filter((g) => g.slug !== current).slice(0, MAX);
  }, [data, query, current]);
  const picked = results[sel];
  const open = Boolean(query);

  // the field has the keyboard the moment the pill opens, even if the game had it
  useEffect(() => focusSoon(() => input.current), []);
  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => {   // keep the chosen row in view when moving with the keys
    list.current?.querySelector('.spotlight-item.on')?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  // the search page's bar flies in from where this pill is; this one goes at once
  const pill = useRef(null);
  const toPage = () => {
   
    handOff(pill.current);
    if (pill.current?.parentElement) pill.current.parentElement.style.visibility = 'hidden';
    onSearchPage(q);
  };
  const onKey = (e) => {
    // keep these keys to the search (Escape would otherwise close the game too)
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
    if (e.target !== input.current) return;      // (Enter on a button presses that button)
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.max(0, Math.min(s + 1, results.length - 1))); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (e.metaKey || e.ctrlKey || !picked) toPage();
      else { pickedFromSearch(picked.slug); onPick(picked.slug); }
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
        // opens like a drop of liquid: it starts a little narrow and squat, stretches out
        // wider a touch past its size and settles back, the width a beat behind the height
        initial={{ opacity: 0, scaleX: 0.7, scaleY: 0.82 }}
        animate={{ opacity: 1, scaleX: 1, scaleY: 1 }}
        exit={{ opacity: 0, scaleX: 0.96, scaleY: 0.94, transition: { duration: 0.12, ease: 'easeIn' } }}
        transition={{
          scaleX: { type: 'spring', visualDuration: 0.24, bounce: 0.38 },
          scaleY: { type: 'spring', visualDuration: 0.16, bounce: 0.3 },
          opacity: { duration: 0.07 },
        }}
      >
        <div className="spotlight-shadow" style={{ borderRadius: RADIUS }} aria-hidden="true" />
        {/* a bright hairline just outside the pill, added to whatever's behind it (plus-lighter),
            so the pill's edge stays clear over dark and busy games alike */}
        <Squircle ref={pill} radius={RADIUS} className={`spotlight${open ? ' open' : ''}`} ring={{ color: '#ffffff', opacity: 0.2 }} role="dialog" aria-label="Search games">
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
              {!open && <span className="spotlight-tip lbl"><Icon icon={EnterIcon} size={14} stroke={1.8} />Search page</span>}
            </div>

            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  className="spotlight-drop"
                  initial={{ height: 0 }}
                  animate={{ height: 'auto' }}
                  exit={{ height: 0 }}
                  transition={{ type: 'spring', visualDuration: 0.24, bounce: 0.12 }}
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
                        onPointerMove={() => setSel(i)}
                        onClick={() => { pickedFromSearch(g.slug); onPick(g.slug); }}
                      >
                        <Thumb game={g} size={THUMB} />
                        <span className="spotlight-name lbl">{g.name}</span>
                        {i === sel && <Icon icon={EnterIcon} size={16} stroke={1.8} className="spotlight-enter" aria-label="Enter" />}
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
