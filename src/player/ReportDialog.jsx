// Report a problem, from the ... menu: the Welcome popup's box and spring, with the game
// at the top and a box for saying what went wrong. Writing something is optional:
// Send report sends it either way.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { Icon, Squircle } from '../components/ui.jsx';
import { Thumb } from '../components/GameCard.jsx';

const MAX = 1000;

export default function ReportDialog({ game, open, onSend, onClose }) {
  const [text, setText] = useState('');
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    setText('');
    const t = setTimeout(() => box.current?.focus({ preventScroll: true }), 60);
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => { clearTimeout(t); window.removeEventListener('keydown', key, true); };
  }, [open]);
  const send = (e) => { e?.preventDefault(); onSend(text.trim()); };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div key="report" className="hi-layer report-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2, delay: 0.04 } }} transition={{ duration: 0.25 }}>
          <div className="hi-away" onClick={onClose} />
          <motion.div className="hi-pop report-pop" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
            <Squircle as="form" radius={32} border="#ffffff" borderOpacity={0.1} role="dialog" aria-modal="true" aria-labelledby="report-title" className="hi-box r-box" onSubmit={send}>
              <div className="p-corner hi-x r-x"><button type="button" onClick={onClose} aria-label="Close"><Icon icon={Cancel01Icon} size={18} /></button></div>
              <div className="r-game">
                <Thumb game={game} size={44} />
                <div className="r-words">
                  <h2 id="report-title">Report a problem</h2>
                  <span className="lbl">{game.name}</span>
                </div>
              </div>
              <Squircle radius={18} className="r-field">
                <textarea ref={box} className="c-text" rows={4} maxLength={MAX} aria-label="What went wrong (optional)"
                  placeholder="What went wrong? Optional, but it helps us fix it."
                  value={text} onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(e); }} />
              </Squircle>
              <div className="r-ends">
                <button type="button" className="j-out" onClick={onClose}>Cancel</button>
                <Squircle as="button" radius={18} type="submit" className="p-btn strong"><span className="lbl">Send report</span></Squircle>
              </div>
            </Squircle>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
