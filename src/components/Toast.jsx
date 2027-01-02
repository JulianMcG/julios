// A short message that drops in at the top of the screen: toast(icon, text, { game, look }).
// From a friend, it's their name with a note under it: { face, note, long }.
// look: 'heart' (pink, filled), 'good' (green), 'bad' (red), 'online' (a green dot on their picture)
// Hovering holds it there; clicking sends it away (doing its onClick first, if it has one).
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Thumb, iconRadius } from './GameCard.jsx';
import { AvatarImg, Icon, Name, Squircle } from './ui.jsx';

// The toast's corners are concentric with the picture at its start: the picture's own
// radius plus the gap round it (the gap is the same at the side as above and below).
// So a game's toast is a box, and a friend's is a pill.
const HEIGHT = { one: 48, two: 62 };
const RING = 2.5; // the cut round a picture laid over another, in the toast's colour

let show = () => {};
let next = 0;
export const toast = (icon, text, { look = '', ...more } = {}) => show({ id: ++next, icon, text, look, ...more });

// The toast itself, without the coming and going (the /toasts page draws these still).
export function ToastCard({ t, onClick }) {
  const { icon, text, look, game, face } = t;
  // a game's toast says which game under its words
  const note = t.note || (game && !face ? game.name : null);
  // the icon sits plainly beside the words, in their colour (pink for a like, red when something
  // went wrong), not in a badge or a coloured circle
  const glyph = icon && <Icon icon={icon} size={game && !face ? 15 : 18} stroke={game && !face ? 2.1 : 1.9} fill={look === 'heart' ? 'currentColor' : 'none'} />;
  const inline = game && !face && glyph;
  const height = note ? HEIGHT.two : HEIGHT.one;
  let lead, size = 0;
  if (face) {
    size = 40;
    const badge = 20, br = iconRadius(badge) + RING;
    lead = (
      <span className="toast-lead">
        <AvatarImg avatar={face.avatar} own={face.avatar?.own ? `/api/picture?u=${encodeURIComponent(face.name)}&v=${face.avatar.own}` : null} size={size} />
        {game ? (
          <span className="toast-badge game">
            <Squircle radius={br} className="toast-ring" style={{ inset: -RING }} />
            <Thumb game={game} size={badge} />
          </span>
        ) : look === 'online' && <span className="toast-badge dot" />}
      </span>
    );
  } else if (game) {
    size = note ? 38 : 30;
    lead = (
      <span className="toast-lead">
        <Thumb game={game} size={size} />
      </span>
    );
  } else if (glyph) {
    size = 30;
    lead = <span className={`toast-chip ${look}`}>{glyph}</span>;
  }
  const box = note ? 38 : 30; // (words alone: the corners a game's toast of the same height has)
  const r = face || (!game && size) ? size / 2 : iconRadius(size || box);
  const gap = (height - (size || box)) / 2;
  const radius = r + gap;
  return (
    <Squircle radius={radius} className={`toast${note ? ' two' : ''}${lead ? '' : ' bare'}`} style={lead ? { paddingLeft: gap } : null}
      border="#ffffff" borderOpacity={0.09} onClick={onClick}>
      {lead}
      <span className="toast-words">
        <span className="toast-title">{inline && <span className={`toast-glyph ${look}`}>{glyph}</span>}{face ? <Name name={text} /> : text}</span>
        {note && <small>{note}</small>}
      </span>
    </Squircle>
  );
}

export default function Toasts() {
  const [t, setT] = useState(null);
  const [held, setHeld] = useState(false);
  const left = useRef({ id: 0, ms: 0 }); // how long the one showing has left
  useEffect(() => { show = (x) => { left.current = { id: x.id, ms: x.long ? 4000 : 2600 }; setT(x); }; return () => { show = () => {}; }; }, []);
  useEffect(() => {
    if (!t || held) return undefined;
    const start = Date.now();
    const timer = setTimeout(() => setT(null), left.current.ms);
    return () => {
      clearTimeout(timer);
      // (held: it carries on later with a little more time than it had)
      if (left.current.id === t.id) left.current.ms = Math.max(900, left.current.ms - (Date.now() - start));
    };
  }, [t, held]);
  return createPortal(
    <div className="toasts" role="status">
      <AnimatePresence onExitComplete={() => setHeld(false)}>
        {t && (
          <motion.div key={t.id} className={`toast-slot${t.onClick ? ' go' : ''}`}
            onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
            initial={{ opacity: 0, y: -28, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.97, transition: { duration: 0.16 } }} transition={{ type: 'spring', stiffness: 480, damping: 32 }}>
            <ToastCard t={t} onClick={() => { t.onClick?.(); setT(null); }} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>, document.body);
}
