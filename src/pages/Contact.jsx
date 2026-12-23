// /contact: a message to Julian, without anyone needing an email of their own. It's
// the third page beside the Terms and the Privacy Policy, built from the same pieces
// as the panel: its sliding pill for what it's about, its fields and its button.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { Icon, Squircle } from '../components/ui.jsx';
import { Button } from '../components/Panel.jsx';
import { useStore } from '../store.js';
import { sendMessage } from '../inbox.js';

const spring = { type: 'spring', stiffness: 500, damping: 38 };   // the nav's
const swap = { initial: { opacity: 0, y: 8, filter: 'blur(4px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' }, exit: { opacity: 0, y: -8, filter: 'blur(4px)' }, transition: { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] } };
const TOPICS = [['idea', 'An idea'], ['bug', 'Something’s broken'], ['game', 'About a game'], ['other', 'Something else']];
const MAX = 3000;
const DRAFT = 'julios:contact-draft';     // (kept while the tab is open, so a trip to the Terms doesn't lose it)

const readDraft = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT)) || {}; } catch { return {}; } };

export default function Contact() {
  const user = useStore((s) => s.user);
  const [draft] = useState(readDraft);
  const [topic, setTopic] = useState(draft.topic || 'idea');
  const [text, setText] = useState(draft.text || '');
  const [reach, setReach] = useState(draft.reach || '');
  const [oops, setOops] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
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
    el.style.height = `${Math.max(el.scrollHeight, 168)}px`;
  }, [text, sent]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (text.trim().length < 2) { setOops('Write your message first.'); box.current?.focus(); return; }
    setBusy(true);
    const no = await sendMessage({ topic, text, reach, hp: trap.current?.value || '', ms: Date.now() - opened.current });
    setBusy(false);
    if (no) { setOops(no); return; }
    setSent({ reply: !!reach.trim() }); setText(''); setReach(''); setOops(null);
    try { sessionStorage.removeItem(DRAFT); } catch { /* private mode */ }
  };
  const again = () => { setSent(false); setTopic('idea'); opened.current = Date.now(); };

  return (
    <>
      <h1 className="page-title">Contact us</h1>
      <p className="p-sum legal-sum">Found a bug, have an idea, or made a game that’s on here? <b>Every message gets read.</b></p>
      <AnimatePresence mode="wait" initial={false}>
        {sent ? (
          <motion.div key="sent" className="c-sent" {...swap}>
            <motion.span className="c-tick" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 16, delay: 0.08 }}>
              <Icon icon={Tick02Icon} size={26} />
            </motion.span>
            <h2>Sent. Thanks for writing.</h2>
            <p>{sent.reply ? 'If it needs an answer, we’ll get back to you.' : 'We read it, even if we don’t write back.'}</p>
            <Button onClick={again}>Send another</Button>
          </motion.div>
        ) : (
          <motion.form key="form" className="c-form" onSubmit={submit} noValidate {...swap}>
            <Squircle radius={22} className="p-pick c-pick" role="group" aria-label="What it’s about">
              {TOPICS.map(([k, name]) => (
                <button key={k} type="button" aria-pressed={k === topic} className={k === topic ? 'on' : ''} onClick={() => setTopic(k)}>
                  {k === topic && <motion.span layoutId="contact-pick" className="nav-active" transition={spring}><Squircle radius={17} className="nav-active-fill" /></motion.span>}
                  <span className="lbl">{name}</span>
                </button>
              ))}
            </Squircle>
            <Squircle as="textarea" ref={box} radius={18} className="p-field c-text" aria-label="Your message" maxLength={MAX} rows={6}
              placeholder={topic === 'bug' ? 'What happened, and where?' : topic === 'game' ? 'Which game, and what about it?' : 'What’s on your mind?'}
              value={text} onChange={(e) => { setText(e.target.value); setOops(null); }} />
            {text.length > MAX - 300 && <p className="c-count muted">{MAX - text.length} left</p>}
            <Squircle as="input" radius={14} className="p-field" type="text" aria-label="Email or username, if you’d like a reply" placeholder="Email or username, if you’d like a reply"
              autoComplete="email" maxLength={200} value={reach} onChange={(e) => setReach(e.target.value)} />
            {/* people never see this one; bots fill it in */}
            <input ref={trap} className="c-trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {oops && <p className="p-oops" role="alert">{oops}</p>}
            <div className="c-end">
              <Button type="submit" radius={14} className="strong" disabled={busy}>{busy ? 'Sending…' : 'Send'}</Button>
              <p className="muted">{user?.username ? <>Sent as <b>@{user.username}</b>. </> : null}Don’t include passwords or anything private.</p>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
      <p className="muted c-hint">A game not working? Use <b>Report a problem</b> in the game’s menu, and we’ll know which one.</p>
    </>
  );
}
