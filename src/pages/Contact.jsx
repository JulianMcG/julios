// /contact: a message to Julian, without anyone needing an email of their own. It's
// the third page beside the Terms and the Privacy Policy, and it's made of the site's
// own pieces: the welcome card's drifting wall of games on top, the nav's gliding
// pill for what it's about, and the panel's boxes of rows for the message itself.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flag02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { Avatar, Icon, Squircle } from '../components/ui.jsx';
import { Button, Group, WALL, Words } from '../components/Panel.jsx';
import { GlidePills } from '../components/PillGlide.jsx';
import { Thumb } from '../components/GameCard.jsx';
import { toast } from '../components/Toast.jsx';
import { useGames } from '../data.js';
import { useStore } from '../store.js';
import { sendMessage } from '../inbox.js';

const swap = { initial: { opacity: 0, y: 10, filter: 'blur(4px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' }, exit: { opacity: 0, y: -10, filter: 'blur(4px)' }, transition: { duration: 0.24, ease: [0.2, 0.8, 0.2, 1] } };
const TOPICS = [['idea', 'An idea'], ['bug', 'Something’s broken'], ['game', 'About a game'], ['other', 'Something else']];
const ASK = { idea: 'What should Julio’s have?', bug: 'What happened, and where?', game: 'Which game, and what about it?', other: 'What’s on your mind?' };
const MAX = 3000;
const DRAFT = 'julios:contact-draft';     // (kept while the tab is open, so a trip to the Terms doesn't lose it)

const readDraft = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT)) || {}; } catch { return {}; } };

// the welcome card's wall of games, drifting by behind the title
function Sky() {
  const data = useGames();
  return (
    <Squircle radius={28} className="c-sky" aria-hidden="true">
      <div className="j-wall">
        {WALL.map((row, i) => {
          const games = row.map((x) => data?.bySlug[x]).filter((g) => g?.icon);
          return (
            <div key={i} className="j-row" style={{ animationDuration: `${52 + (i % 4) * 8}s`, animationDirection: i % 2 ? 'reverse' : 'normal' }}>
              {[...games, ...games, ...games, ...games].map((g, k) => <span key={k} className="j-game"><Thumb game={g} size={84} /></span>)}
            </div>
          );
        })}
      </div>
    </Squircle>
  );
}

export default function Contact() {
  const user = useStore((s) => s.user);
  const [draft] = useState(readDraft);
  const [topic, setTopic] = useState(draft.topic || 'idea');
  const [text, setText] = useState(draft.text || '');
  const [reach, setReach] = useState(draft.reach || '');
  const [oops, setOops] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);     // { reply }
  const opened = useRef(Date.now());
  const trap = useRef(null);
  const box = useRef(null);

  useEffect(() => {
    try { sessionStorage.setItem(DRAFT, JSON.stringify({ topic, text, reach })); } catch { /* private mode */ }
  }, [topic, text, reach]);

  // the message box grows with what's in it
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 150)}px`;
  }, [text, sent]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (text.trim().length < 2) { setOops('Write your message first.'); box.current?.focus(); return; }
    setBusy(true);
    const no = await sendMessage({ topic, text, reach, hp: trap.current?.value || '', ms: Date.now() - opened.current });
    setBusy(false);
    if (no) { setOops(no); return; }
    toast(Tick02Icon, 'Message sent, thanks');
    setSent({ reply: !!reach.trim() || !!user?.username });
    setText(''); setReach(''); setOops(null);
    try { sessionStorage.removeItem(DRAFT); } catch { /* private mode */ }
  };
  const again = () => { setSent(null); setTopic('idea'); opened.current = Date.now(); };

  return (
    <div className="c-page">
      <Sky />
      <h1 className="page-title c-title">Contact us</h1>
      <p className="p-sum legal-sum c-sum">Found a bug, have an idea, or made a game that’s on here? <b>Every message gets read.</b></p>
      <AnimatePresence mode="wait" initial={false}>
        {sent ? (
          <motion.div key="sent" className="empty-state c-sent" {...swap}>
            <motion.span className="c-tick" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 16, delay: 0.08 }}>
              <Icon icon={Tick02Icon} size={28} />
            </motion.span>
            <h3>Sent. Thanks for writing.</h3>
            <p>{sent.reply ? 'If it needs an answer, we’ll get back to you.' : 'We read it, even if we don’t write back.'}</p>
            <Button onClick={again}>Send another</Button>
          </motion.div>
        ) : (
          <motion.form key="form" className="c-form" onSubmit={submit} noValidate {...swap}>
            <section className="p-group">
              <h3>What’s it about?</h3>
              <GlidePills layout="contact-pick" className="c-pick" label="What it’s about" value={topic} onChange={setTopic} options={TOPICS} />
            </section>
            <Group title="Your message">
              <textarea ref={box} className="c-text" aria-label="Your message" maxLength={MAX} rows={5} placeholder={ASK[topic]}
                value={text} onChange={(e) => { setText(e.target.value); setOops(null); }} />
              {text.length > MAX - 300 && <p className="c-count muted">{MAX - text.length} left</p>}
              {user?.username && (
                <div className="p-row c-me">
                  <Avatar size={36} />
                  <Words name={`Sending as @${user.username}`} note="So we know who it’s from" />
                </div>
              )}
              <label className="p-row c-reach">
                <Words name="Want a reply?" note="Leave an email or a username" />
                <input type="text" className="c-field" placeholder="Optional" aria-label="Email or username, if you’d like a reply"
                  autoComplete="email" maxLength={200} value={reach} onChange={(e) => setReach(e.target.value)} />
              </label>
            </Group>
            {/* people never see this one; bots fill it in */}
            <input ref={trap} className="c-trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {oops && <p className="p-oops" role="alert">{oops}</p>}
            <div className="c-end">
              <Button type="submit" radius={18} className="strong" disabled={busy}>{busy ? 'Sending…' : 'Send'}</Button>
              <p className="muted">Don’t include passwords or anything private.</p>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
      <Group>
        <div className="p-row c-hint">
          <Icon icon={Flag02Icon} size={20} />
          <Words name="A game not working?" note="Use Report a problem in the game’s menu, and we’ll know which one." />
        </div>
      </Group>
    </div>
  );
}
