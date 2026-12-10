// A short message that drops in at the top of the screen: toast(icon, text, { game, look }).
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { IconImg } from './GameCard.jsx';
import { Icon, Squircle } from './ui.jsx';

let show = () => {};
let next = 0;
// look: 'heart' fills the icon in pink
export const toast = (icon, text, { game, look = '' } = {}) => show({ id: ++next, icon, text, game, look });

export default function Toasts() {
  const [t, setT] = useState(null);
  useEffect(() => { show = setT; return () => { show = () => {}; }; }, []);
  useEffect(() => {
    if (!t) return undefined;
    const timer = setTimeout(() => setT(null), 2400);
    return () => clearTimeout(timer);
  }, [t]);
  return createPortal(
    <div className="toasts" role="status">
      <AnimatePresence>
        {t && (
          <motion.div key={t.id} className="toast-slot" initial={{ opacity: 0, y: -28, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.97, transition: { duration: 0.16 } }} transition={{ type: 'spring', stiffness: 480, damping: 32 }}>
            <Squircle radius={18} className="toast" border="#3a3b44">
              {t.game?.icon && <Squircle radius={10} className="toast-pic"><IconImg game={t.game} /></Squircle>}
              <span className="lbl">{t.text}</span>
              <span className={`toast-icon ${t.look}`}>
                <Icon icon={t.icon} size={18} fill={t.look === 'heart' ? 'currentColor' : 'none'} />
              </span>
            </Squircle>
          </motion.div>
        )}
      </AnimatePresence>
    </div>, document.body);
}
