import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Thumb } from '../components/GameCard.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { SEARCH_STROKE, SearchIcon } from '../components/Nav.jsx';
import { search, useGames } from '../data.js';

const MAX = 8;
const RADIUS = 26;   // half the field's height: a pill until results open under it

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
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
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
        {/* with the game's ambient light on, the pill takes the bar's glass look: the game's
            colours, blurred, glow through it */}
        <Squircle radius={RADIUS} className={`spotlight${open ? ' open' : ''}${glow ? ' glow' : ''}`} border="#ffffff" borderOpacity={glow ? 0.1 : 0.07} role="dialog" aria-label="Search games">
          <div className="spotlight-body">
            <div className="spotlight-field">
              <Icon icon={SearchIcon} size={20} stroke={SEARCH_STROKE} />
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
                  transition={{ type: 'spring', stiffness: 500, damping: 44 }}
                >
                  <div className="spotlight-list" role="listbox" ref={list}>
                    {!results.length && <div className="spotlight-section lbl">No games found</div>}
                    {results.map((g, i) => (
                      <Squircle as="button" radius={14}
                        key={g.slug}
                        type="button"
                        role="option"
                        aria-selected={i === sel}
                        className={`spotlight-item${i === sel ? ' on' : ''}`}
                        onPointerMove={() => setSel(i)}
                        onClick={() => onPick(g.slug)}
                      >
                        <Thumb game={g} size={26} />
                        <span className="spotlight-name lbl">{g.name}</span>
                      </Squircle>
                    ))}
                    {!results.length && (
                      <Squircle as="button" radius={14} type="button" className="spotlight-item on" onClick={toPage}>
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
