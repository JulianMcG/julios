// A short message that drops in at the top of the screen: toast(icon, text, { game, look }).
// From a friend, it's their name with a note under it: { face, note, long }.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { IconImg } from './GameCard.jsx';
import { AvatarImg, Icon, Name, Squircle } from './ui.jsx';

let show = () => {};
let next = 0;
// look: 'heart' fills the icon in pink
export const toast = (icon, text, { look = '', ...more } = {}) => show({ id: ++next, icon, text, look, ...more });

export default function Toasts() {
  const [t, setT] = useState(null);
  useEffect(() => { show = setT; return () => { show = () => {}; }; }, []);
  useEffect(() => {
    if (!t) return undefined;
    const timer = setTimeout(() => setT(null), t.long ? 4000 : 2400);
    return () => clearTimeout(timer);
  }, [t]);
  return createPortal(
    <div className="toasts" role="status">
      <AnimatePresence>
        {t && (
          <motion.div key={t.id} className="toast-slot" initial={{ opacity: 0, y: -28, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.97, transition: { duration: 0.16 } }} transition={{ type: 'spring', stiffness: 480, damping: 32 }}>
            <Squircle radius={t.note ? 18 : 14} className={`toast${t.note ? ' two' : ''}`} border="#3a3b44">
              {t.game?.icon ? <Squircle radius={t.note ? 9 : 7} className="toast-pic"><IconImg game={t.game} /></Squircle>
                : t.face && <AvatarImg avatar={t.face.avatar} own={t.face.avatar?.own ? `/api/picture?u=${encodeURIComponent(t.face.name)}&v=${t.face.avatar.own}` : null} size={40} />}
              <span className="toast-words"><span className="lbl">{t.face ? <Name name={t.text} /> : t.text}</span>{t.note && <small>{t.note}</small>}</span>
              {t.icon && <span className={`toast-icon ${t.look}`}>
                <Icon icon={t.icon} size={18} fill={t.look === 'heart' ? 'currentColor' : 'none'} />
              </span>}
            </Squircle>
          </motion.div>
        )}
      </AnimatePresence>
    </div>, document.body);
}
