// The developer panel: a workspace for the games on Julio's. Games down the left, the
// one that's picked running in the middle, its details on the right. Nothing reaches
// the site until it's published, however many changes that is, all at once.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { AnimatePresence, motion } from 'motion/react';
import '@fontsource-variable/google-sans-code';
import { Alert02Icon, ArrowDown01Icon, ArrowExpand01Icon, ArrowRight01Icon, ArrowUpRight01Icon, Cancel01Icon, Delete02Icon, FilterIcon, ImageUpload01Icon, MoreHorizontalIcon, PlusSignIcon, Redo03Icon, Refresh01Icon, Search01Icon, SparklesIcon, Tick02Icon, Undo03Icon } from '@hugeicons/core-free-icons';
import { shrink } from '../components/Panel.jsx';
import { iconRadius, Thumb } from '../components/GameCard.jsx';
import { ProfileButton } from '../components/Nav.jsx';
import { Icon, Logo, Squircle } from '../components/ui.jsx';
import { ask } from '../account.js';
import { label, loadGames, search } from '../data.js';
import { isLink, keepDrafts, linksIn, loadDrafts, nameFromCode, nameFromFile, onDrafts } from '../drafts.js';
import NotFound from './NotFound.jsx';
import { gamePage, slugOf } from '../embed.js';
import { navigate } from '../router.js';
import { SANDBOX, keepSandboxed } from '../guard.js';
import { useLight } from '../theme.js';

// TEST ONLY: ?mockdev fakes the panel's sign-in; Publish sends nothing and says what it would have sent
const call = (body) => location.search.includes('mockdev') ? Promise.resolve(body.do === 'hello' ? { ready: true, connected: true } : { error: `Test, nothing sent. Would send: ${(body.changes || []).map((c) => `${c.name}: ${c.banner === false ? 'banner off' : typeof c.banner === 'string' ? `new banner (${c.banner.slice(5, c.banner.indexOf(';'))}, ${Math.round(c.banner.length * 0.75 / 1024)} KB)` : 'banner unchanged'}`).join('; ')}` }) : ask('dev', 'POST', body).catch(() => ({ error: 'Couldn’t reach Julio’s. Try again.' }));
const latest = () => fetch('/games.json', { cache: 'no-store' }).then((r) => r.json());
// Trending is never picked here. The special genres are picked, but behind their own
// button, and a game still needs an ordinary genre as well.
const SPECIAL = ['holiday', 'julios-originals'];
const genresOf = (cats) => cats.filter((c) => c !== 'trending' && !SPECIAL.includes(c));
const specialOf = (cats) => SPECIAL.filter((c) => cats.includes(c));
const MAX_SEND = 3_300_000;        // about as much as one request can carry

// A draft: { id, slug (null if it's new), name, code, about, cats, pic, banner, remove }
// (banner: a new picture, false to take the old one off, null to leave it as it is)
const blank = () => ({ id: `new:${crypto.randomUUID()}`, slug: null, name: '', code: '', about: '', cats: [], pic: null, banner: null, remove: false });
const fromGame = (g) => ({ id: `game:${g.slug}`, slug: g.slug, name: g.name, code: '', about: g.description || '', cats: g.categories, pic: null, banner: null, remove: false });
const sameAs = (d, g) => !d.remove && !d.code.trim() && !d.pic && d.banner == null && d.name === g.name && d.about === (g.description || '') && [...d.cats].sort().join() === [...g.categories].sort().join();
const empty = (d) => !d.slug && !d.name && !d.code && !d.about && !d.pic && !d.banner && !d.cats.length;
// the banner it has, counting what's not published yet
const bannerOf = (d, game) => (typeof d.banner === 'string' ? d.banner : d.banner === false ? null : game?.banner || null);
// banners are wide, like the Featured card on a big screen (a phone shows the middle of it)
const BANNER = [1280, 720];
const readBanner = (file) => shrink(file, ...BANNER);

// everything that's stopping it being published, or null
const checked = new Map();        // (checking a big game's code takes a moment, so only once)
function codeError(code) {
  if (!checked.has(code)) { if (checked.size > 100) checked.clear(); checked.set(code, gamePage(code).error); }
  return checked.get(code);
}
function problem(d, drafts, list) {
  if (d.slug && !list.games.some((g) => g.slug === d.slug)) return ['This game isn’t on Julio’s anymore'];
  if (d.remove) return null;
  const wrong = [], slug = slugOf(d.name), code = d.code.trim();
  if (!d.name.trim()) wrong.push('Add a name');
  else if (!slug) wrong.push('Put a letter or number in the name');
  else if (!d.slug && list.games.some((g) => g.slug === slug)) wrong.push('There’s already a game with this name');
  else if (!d.slug && drafts.some((x) => x !== d && !x.slug && slugOf(x.name) === slug)) wrong.push('You’ve added this game twice');
  const no = code ? codeError(code) : !d.slug && 'Add the game’s code or link';
  if (no) wrong.push(no.replace(/\.$/, ''));
  if (!d.slug && !d.pic) wrong.push('Add an icon');
  if (!genresOf(d.cats).length) wrong.push('Pick a genre');
  return wrong.length ? wrong : null;
}

// an icon, ready to save, with its two colours, and whether any of it is see-through
async function readIcon(file) {
  const icon = await shrink(file, 350, 350);
  const im = new Image();
  im.src = icon;
  await im.decode();
  const c = Object.assign(document.createElement('canvas'), { width: 24, height: 24 });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, 24, 24);
  const half = (y) => {
    const d = g.getImageData(0, y, 24, 12).data, sum = [0, 0, 0];
    let solid = 0;
    for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; solid += a; for (let k = 0; k < 3; k++) sum[k] += d[i + k] * a; }
    return { hex: `#${sum.map((n) => Math.round(n / (solid || 1)).toString(16).padStart(2, '0')).join('')}`, solid };
  };
  const top = half(0), low = half(12);
  return { icon, color: [top.hex, low.hex], clear: seeThrough(im) };
}

// Whether an icon has see-through parts, so it sits on a blurred copy of itself
// (like 2048's): more than 0.1% of it at all see-through, looked at full size,
// so rounded corners and cut-out shapes count but a stray soft pixel doesn't.
// (scripts/see_through.py does the same for icons added some other way.)
function seeThrough(im) {
  const n = 350;
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data;
  let open = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) open++;
  return open > n * n * 0.001;
}

export default function Dev({ who }) {
  const [me, setMe] = useState(null);
  const [list, setList] = useState(null);            // the games, as published
  const [drafts, setDrafts] = useState(null);
  const now = useRef([]);                            // the drafts, up to the moment
  const [at, setAt] = useState(null);                // the id of what's picked
  const [pane, setPane] = useState('games');         // which one a small screen shows
  const [sent, setSent] = useState(null);            // on its way live: { games, gone, live }
  const [pub, setPub] = useState(false);             // reviewing before publishing
  const [again, setAgain] = useState(0);             // the preview, started over
  const [over, setOver] = useState(false);           // holding files over it
  const [note, setNote] = useState('');
  const [menu, setMenu] = useState(null);            // what can be done to a game: { id, by }
  const [sure, setSure] = useState(null);            // about to be deleted: { id, by }
  const [fresh, setFresh] = useState(0);             // its details, started over
  const [wide, setWide] = useState(() => { try { const x = JSON.parse(localStorage.getItem('julios-dev-sides')); return { left: x.left || SIDE, right: x.right || SIDE }; } catch { return { left: SIDE, right: SIDE }; } });
  const resize = (side, w) => setWide((was) => { const x = { ...was, [side]: Math.round(Math.min(MAX_SIDE, Math.max(MIN_SIDE[side], w))) }; try { localStorage.setItem('julios-dev-sides', JSON.stringify(x)); } catch { /* fine */ } return x; });
  const find = useRef(null);
  const later = useRef(0);
  const working = useRef(false);                     // publishing, right now
  const past = useRef([]), ahead = useRef([]), last = useRef({});     // for undo and redo
  const light = useLight();

  const hello = () => call({ do: 'hello' }).then((r) => setMe((x) => (r.error && x?.ready ? x : r)));
  useEffect(() => {
    hello();
    loadGames().then((d) => setList((x) => x || d)).catch(() => {});
    latest().then(setList).catch(() => setNote('Couldn’t load the games. Reload to try again.'));
    loadDrafts(who).then((d) => { now.current = d; setDrafts(d); });
    return onDrafts(who, (d) => { clearTimeout(later.current); later.current = 0; past.current = []; ahead.current = []; now.current = d; setDrafts(d); });
  }, [who]);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(''), note.undo ? 10000 : 5000); return () => clearTimeout(t); }, [note]);

  const save = useCallback((next) => { clearTimeout(later.current); later.current = 0; now.current = next; setDrafts(next); keepDrafts(who, next); }, [who]);
  // (typing in one place is all one thing to undo)
  const remember = useCallback((key) => {
    const t = Date.now();
    if (!key || key !== last.current.key || t - last.current.t > 1500) past.current = [...past.current.slice(-99), now.current];
    last.current = { key, t };
    ahead.current = [];
  }, []);
  useEffect(() => {
    const flush = () => { if (later.current && document.visibilityState === 'hidden') { clearTimeout(later.current); later.current = 0; keepDrafts(who, now.current); } };
    document.addEventListener('visibilitychange', flush);
    return () => document.removeEventListener('visibilitychange', flush);
  }, [who]);
  const put = useCallback((next) => { remember(); save(next); }, [remember, save]);
  // (typing is drawn at once, and kept a moment later)
  const type = useCallback((next, key) => { remember(key); now.current = next; setDrafts(next); clearTimeout(later.current); later.current = setTimeout(() => { later.current = 0; keepDrafts(who, now.current); }, 400); }, [who, remember]);
  const step = (from, to) => {
    if (!from.current.length) return;
    to.current = [...to.current, now.current];
    last.current = {};
    const then = from.current[from.current.length - 1];
    from.current = from.current.slice(0, -1);
    save(then);
    setFresh((n) => n + 1);
  };
  const undo = () => step(past, ahead), redo = () => step(ahead, past);

  const get = useCallback((id) => now.current.find((d) => d.id === id) || (list?.games.some((g) => `game:${g.slug}` === id) ? fromGame(list.games.find((g) => `game:${g.slug}` === id)) : null), [list]);
  const change = useCallback((id, what) => {
    const d = get(id);
    if (!d) return;
    if (typeof what === 'function') what = what(d);       // (worked out from the very latest)
    const next = { ...d, ...what };
    const g = next.slug && list.games.find((x) => x.slug === next.slug);
    const key = what.cats || what.pic || what.remove || 'banner' in what ? null : id + Object.keys(what);
    if (g && sameAs(next, g)) type(now.current.filter((x) => x.id !== id), key);
    else type(now.current.some((x) => x.id === id) ? now.current.map((x) => (x.id === id ? next : x)) : [next, ...now.current], key);
  }, [get, list, type]);
  const pick = (id) => { if (working.current) return; setAt(id); setPub(false); if (id) setPane('details'); };
  const add = (...made) => {
    const fresh = made.map((m) => ({ ...blank(), ...m }));
    put([...fresh, ...now.current.filter((d) => !empty(d))]);
    pick(fresh[0].id);
    return fresh;
  };
  const drop = (id) => { put(now.current.filter((d) => d.id !== id)); if (at !== id) return; if (!id.startsWith('game:')) setAt(null); setFresh((n) => n + 1); };

  // deleted (or, if it's on Julio's, set to come off), with a way back
  const bin = (id) => {
    const d = get(id), i = now.current.findIndex((x) => x.id === id), was = now.current[i], open = at === id;
    if (d.slug) change(id, { ...fromGame(list.games.find((g) => g.slug === d.slug)), remove: true });
    else drop(id);
    setNote({ text: d.slug ? `${d.name} comes off Julio’s when you publish` : `Deleted ${d.name || 'New game'}`, undo: () => {
      const rest = now.current.filter((x) => x.id !== id);
      if (was) rest.splice(Math.min(i, rest.length), 0, was);
      put(rest);
      setFresh((n) => n + 1);
      if (open) setAt(id);
      setNote('');
    } });
  };

  // pasted: a list of links makes a game from each
  const paste = (text) => {
    const links = linksIn(text);
    if (links) { add(...links.map((code) => ({ code, name: nameFromCode(code) }))); setNote(`Made ${links.length} games from those links`); return; }
    const made = gamePage(text);
    if (made.error) { setNote('That isn’t a link or a game’s code'); return; }
    const d = at && get(at);
    if (d && !d.slug && !d.code.trim()) change(at, { code: text, ...(d.name ? null : { name: nameFromCode(text) }) });
    else add({ code: text, name: nameFromCode(text) });
  };
  // files: pictures are icons and web pages are games, paired up by name
  const take = async (files) => {
    const all = [...files], oops = [];
    for (const f of all) {
      const image = f.type.startsWith('image/'), html = /\.html?$/i.test(f.name) || f.type === 'text/html';
      if (!image && !html) { oops.push(f.name); continue; }
      let has;
      try { has = image ? { pic: await readIcon(f) } : { code: await f.text() }; } catch { oops.push(f.name); continue; }
      if (image && all.length === 1 && at) { change(at, has); continue; }
      const name = nameFromFile(f.name), slug = slugOf(name);
      const d = now.current.find((x) => slugOf(x.name) === slug) || (list.games.some((g) => g.slug === slug) ? get(`game:${slug}`) : null);
      if (d) { change(d.id, has); if (all.length === 1) pick(d.id); } else add({ ...has, name });
    }
    if (oops.length) setNote(`Couldn’t use ${oops.length === 1 ? oops[0] : `${oops.length} files`}. Drop pictures or HTML files.`);
  };

  const q = useRef({});
  const ready = me?.ready && list && drafts;
  useEffect(() => {
    if (!ready) return undefined;
    const typing = (e) => e.target.closest?.('input:not([type=file]), textarea');
    // (your own panel and the code editor, over this one, have the keyboard to themselves)
    const away = () => working.current || document.querySelector('.profile-menu, .dv-modal');
    const onPaste = (e) => {
      if (away()) return;
      const images = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'));
      if (images.length) { e.preventDefault(); q.current.take(images); return; }
      const text = e.clipboardData.getData('text/plain');
      // (code or a link pasted where the name goes is meant for the game)
      const game = e.target.classList?.contains('dv-title') && (isLink(text) || /<[a-z!]/i.test(text));
      if (!text.trim() || (typing(e) && !game && !(e.target.dataset.code !== undefined && linksIn(text)))) return;
      e.preventDefault();
      q.current.paste(text);
    };
    const onKey = (e) => {
      if (away()) return;
      const mod = e.metaKey || e.ctrlKey;
      const asking = q.current.sure || q.current.menu;
      if (asking && e.key !== 'Escape') return;
      if (mod && e.key === 'Enter') { e.preventDefault(); if (now.current.length) setPub(true); return; }
      if (mod && e.key.toLowerCase() === 'f') { e.preventDefault(); setPane('games'); find.current?.focus(); find.current?.select(); return; }
      if (e.key === 'Escape') { if (q.current.sure) setSure(null); else if (q.current.menu) setMenu(null); else if (q.current.pub) setPub(false); else if (typing(e)) e.target.blur(); else setAt(null); return; }
      if (mod && e.key.toLowerCase() === 'z' && !typing(e)) { e.preventDefault(); q.current[e.shiftKey ? 'redo' : 'undo'](); return; }
      if (mod || e.altKey || typing(e)) return;
      if (e.key === 'n') { e.preventDefault(); q.current.add({}); }
      if (e.key === '/') { e.preventDefault(); find.current?.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const rows = [...document.querySelectorAll('.dv-left .dv-row')], i = rows.findIndex((x) => x.getAttribute('aria-current') === 'true');
        const top = document.querySelector('.dv-left .dv-scroll').getBoundingClientRect().top;
        const row = i < 0 ? rows.find((x) => x.getBoundingClientRect().top >= top) : rows[Math.min(Math.max(i + (e.key === 'ArrowDown' ? 1 : -1), 0), rows.length - 1)];
        if (row) { e.preventDefault(); row.click(); row.scrollIntoView({ block: 'nearest' }); }
      }
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('paste', onPaste); window.removeEventListener('keydown', onKey); };
  }, [ready]);
  q.current = { take, paste, add, pub, menu, sure, undo, redo };

  // published things take a couple of minutes to go live: keep looking until they have
  const waiting = sent && !sent.live;
  useEffect(() => {
    if (!waiting) return undefined;
    let stop = false;
    const same = (a, b) => a && ['name', 'description', 'icon', 'banner', 'external'].every((k) => a[k] === b[k]) && String(a.categories) === String(b.categories);
    const look = async () => {
      const live = await latest().catch(() => null);
      if (stop || !live) return;
      // (or it's been so long that someone must have changed them since)
      if (Date.now() - sent.at > 6 * 60_000 || sent.games.every((g) => same(live.games.find((x) => x.slug === g.slug), g)) && !sent.gone.some((s) => live.games.some((g) => g.slug === s))) { setList(live); setSent((x) => x && { ...x, live: true }); }
    };
    look();
    const t = setInterval(look, 8000);
    return () => { stop = true; clearInterval(t); };
  }, [waiting, sent]);

  const publish = async (going) => {
    working.current = true;
    try { return await send(going); } finally { working.current = false; }
  };
  const send = async (going) => {
    const changes = going.map((d) => (d.remove ? { slug: d.slug, name: d.name, remove: true } : { ...(d.slug ? { slug: d.slug } : null), name: d.name, code: d.code, categories: d.cats, description: d.about, ...d.pic, ...(d.banner != null && { banner: d.banner }) }));
    // a really big batch goes in a few goes
    const loads = [[]];
    let size = 0;
    changes.forEach((c, i) => {
      const n = new Blob([JSON.stringify(c)]).size;
      if (size && size + n > MAX_SEND) { loads.push([]); size = 0; }
      loads[loads.length - 1].push([c, going[i]]);
      size += n;
    });
    for (const load of loads) {
      const r = await call({ do: 'publish', changes: load.map((x) => x[0]) });
      if (r.error || !r.games) return r.error || 'Something went wrong. Try again.';
      const gone = load.filter((x) => x[0].remove).map((x) => x[0].slug), ids = load.map((x) => x[1].id);
      past.current = []; ahead.current = [];     // (no undoing what's been published)
      save(now.current.filter((d) => !ids.includes(d.id)));
      // (its picture and code aren't on the site for a couple of minutes: show the ones from here till then)
      const here = (g, was) => {
        const d = load.find((x) => (x[0].slug || slugOf(x[0].name)) === g.slug)?.[1], old = was.games.find((x) => x.slug === g.slug);
        const banner = typeof d?.banner === 'string' ? d.banner : d?.banner === false ? null : old?.banner?.startsWith('data:') && old.banner;
        return { ...g, code: d?.code.trim() ? d.code : old?.code, isNew: !old || old.isNew, ...(d?.pic || (old?.icon?.startsWith('data:') ? { icon: old.icon } : null)), ...(banner && { banner }) };
      };
      setList((was) => ({ ...was, games: [...was.games.filter((g) => !gone.includes(g.slug) && !r.games.some((x) => x.slug === g.slug)), ...r.games.map((g) => here(g, was))].sort((a, b) => a.name.localeCompare(b.name)) }));
      setSent((x) => { const touched = [...gone, ...r.games.map((g) => g.slug)], old = x && !x.live ? x : { games: [], gone: [] }; return { games: [...old.games.filter((g) => !touched.includes(g.slug)), ...r.games], gone: [...old.gone.filter((s) => !touched.includes(s)), ...gone], live: false, at: Date.now() }; });
      const first = load.find((x) => x[1].id === at);
      if (first) setAt(first[0].remove ? null : `game:${first[0].slug || slugOf(first[0].name)}`);
    }
    return '';
  };

  if (me?.nope) return <NotFound />;
  if (!ready) {
    return (
      <div className="dv dv-wait">
        {me && !me.ready && <><p>{me.error || 'Almost there. Ask Julian to open this page and let you in.'}</p><DvButton onClick={() => navigate('/')}>Back to Julio’s</DvButton></>}
      </div>
    );
  }
  // what a game's menu offers
  const choices = (id) => {
    const x = get(id);
    if (!x) return [];
    const changed = drafts.some((y) => y.id === id), g = list.games.find((y) => y.slug === x.slug);
    return [
      g && !g.isNew && [ArrowUpRight01Icon, 'Open on Julio’s', () => window.open(`/play/${x.slug}`, '_blank', 'noopener')],
      x.slug && changed && [Undo03Icon, x.remove ? 'Keep it' : 'Undo changes', () => drop(id)],
      x.slug ? !x.remove && g && [Delete02Icon, 'Remove from Julio’s', () => setSure({ id, by: menu.by })] : [Delete02Icon, 'Delete', () => setSure({ id, by: menu.by })],
    ].filter(Boolean);
  };
  const d = at && get(at);
  const game = d?.slug ? list.games.find((g) => g.slug === d.slug) : null;
  return (
    <div className={`dv${d ? ' picked' : ''}`} data-pane={pane} style={{ '--left': `${wide.left}px`, '--right': `${wide.right}px` }}
      onDragOver={(e) => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (!working.current) take(e.dataTransfer.files); }}>
      <header className="dv-top">
        <div className="dv-acts">
          <button type="button" className="dv-home" onClick={() => navigate('/')} aria-label="Back to Julio’s" title="Back to Julio’s"><Logo height={26} light={light} /></button>
          <Tool icon={Undo03Icon} size={18} name="Undo" disabled={!past.current.length} onClick={undo} />
          <Tool icon={Redo03Icon} size={18} name="Redo" disabled={!ahead.current.length} onClick={redo} />
          <Tool icon={Refresh01Icon} size={18} name="Restart the game" disabled={!d || d.remove} onClick={() => setAgain(again + 1)} />
        </div>
        <div className="dv-acts dv-end">
          <Publish drafts={drafts} list={list} sent={sent} open={pub} setOpen={setPub} connected={me.connected} onPublish={publish} onPick={pick} onSeen={() => setSent(null)} />
          <ProfileButton size={34} />
        </div>
      </header>
      <Games list={list} drafts={drafts} at={at} onPick={pick} onAdd={() => add({})} onDelete={(id, by) => setSure({ id, by })} onMenu={(id, by) => setMenu({ id, by })} menu={menu?.id || sure?.id} find={find} me={me} onLet={async (name) => { await call({ do: 'let', name }); hello(); }} />
      <Edge side="left" width={wide.left} onResize={resize} />
      {d && <Edge side="right" width={wide.right} onResize={resize} />}
      <main className="dv-mid">
        <Stage d={d} game={game} again={again} over={over} onAdd={() => add({})} onFiles={take} />
      </main>
      {d && <Details key={`${d.id}${fresh}`} d={d} wrong={drafts.some((x) => x.id === d.id) ? problem(d, drafts, list) : null} game={game} list={list} onChange={(what) => change(d.id, what)} onHold={() => setOver(false)} onNote={setNote} />}
      <AnimatePresence>
        {sure && (
          <Menu key="sure" by={sure.by} width={248} onClose={() => setSure(null)}>
            <div className="dv-sure">
              <p>{get(sure.id)?.slug ? `Remove ${get(sure.id).name} from Julio’s?` : `Delete ${get(sure.id)?.name || 'this game'}?`}</p>
              <div>
                <DvButton onClick={() => setSure(null)}>Cancel</DvButton>
                <DvButton className="strong" autoFocus onClick={() => { setSure(null); bin(sure.id); }}>{get(sure.id)?.slug ? 'Remove' : 'Delete'}</DvButton>
              </div>
            </div>
          </Menu>
        )}
      </AnimatePresence>
      <AnimatePresence>{menu && <Menu key={menu.id} by={menu.by} onClose={() => setMenu(null)}>{choices(menu.id).map(([icon, name, go]) => <MenuItem key={name} icon={icon} onClick={() => { setMenu(null); go(); }}>{name}</MenuItem>)}</Menu>}</AnimatePresence>
      <div className="dv-tabs" role="group" aria-label="Show">
        {[['games', 'Games'], ['stage', 'Preview'], ['details', 'Details']].map(([v, l]) => <button key={v} type="button" disabled={v === 'details' && !d} aria-pressed={pane === v} onClick={() => setPane(v)}><span className="lbl">{l}</span></button>)}
      </div>
      {note && <Squircle radius={9} className="dv-note" role="status"><span className="lbl">{note.text || note}</span>{note.undo && <button type="button" onClick={note.undo}><span className="lbl">Undo</span></button>}</Squircle>}
    </div>
  );
}

/* ---------- pieces ---------- */
const DvButton = ({ className = '', children, ...rest }) => <Squircle as="button" type="button" radius={17} className={`dv-btn ${className}`} {...rest}>{typeof children === 'string' ? <span className="lbl">{children}</span> : children}</Squircle>;
const Tool = ({ icon, name, size = 17, ...rest }) => <Squircle as="button" type="button" radius={17} className="dv-tool" aria-label={name} title={name} {...rest}><Icon icon={icon} size={size} /></Squircle>;
const Pic = ({ d, game, size }) => {
  const icon = d.pic?.icon || game?.icon;
  return icon ? <Thumb key={icon} game={{ slug: '', name: d.name, icon, color: d.pic?.color || game?.color, clear: d.pic ? d.pic.clear : game?.clear }} size={size} />
    : <Squircle as="span" radius={iconRadius(size)} border="#ffffff" borderOpacity={0.1} className="dv-nopic" style={{ width: size, height: size }}><Icon icon={ImageUpload01Icon} size={size > 30 ? 20 : 13} /></Squircle>;
};
// one of two, in a pill
const Segments = ({ name, value, onChange, options }) => (
  <Squircle radius={17} className="dv-seg" role="group" aria-label={name}>
    <span className="dv-seg-on" style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${options.findIndex((o) => o[0] === value) * 100}%)` }}><Squircle radius={14} /></span>
    {options.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}><span className="lbl">{l}</span></button>)}
  </Squircle>
);
// a sidebar's edge, for dragging; twice to put it back
const SIDE = 288, MAX_SIDE = 460, MIN_SIDE = { left: 200, right: 240 };
function Edge({ side, width, onResize }) {
  const el = useRef(null), from = useRef(null);
  const dir = side === 'left' ? 1 : -1;
  const stop = () => { from.current = null; document.documentElement.classList.remove('dv-dragging'); };
  useEffect(() => stop, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={el} className={`dv-edge ${side}`} role="separator" aria-orientation="vertical" aria-label="Resize the sidebar" aria-valuenow={width} aria-valuemin={MIN_SIDE[side]} aria-valuemax={MAX_SIDE} tabIndex={0}
      onPointerDown={(e) => {
        if (e.button) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        // (from how wide it's really drawn: a small window can hold it narrower)
        from.current = { x: e.clientX, w: document.querySelector(`.dv-${side}`).offsetWidth };
        document.documentElement.classList.add('dv-dragging');
      }}
      onPointerMove={(e) => { if (from.current) onResize(side, from.current.w + (e.clientX - from.current.x) * dir); }}
      onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onDoubleClick={() => onResize(side, SIDE)}
      onKeyDown={(e) => { const step = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (step) { e.preventDefault(); onResize(side, width + step * dir); } }} />
  );
}
// a menu by whatever opened it
function Menu({ by, onClose, width, children }) {
  const light = useLight();
  const room = window.innerHeight - by.bottom - 16, up = room < 200 && by.top > room;
  const left = Math.max(12, Math.min(by.left, window.innerWidth - 12 - (width || 190)));
  return createPortal(
    <div className="dv-menu" onContextMenu={(e) => { e.preventDefault(); onClose(); }}>
      <div className="dv-shade" onPointerDown={onClose} />
      <motion.div className="dv-pop" style={{ left, ...(up ? { bottom: window.innerHeight - by.top + 4 } : { top: by.bottom + 4 }) }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }}>
        <Squircle radius={12} className="m-menu" border={light ? '#e3e3e8' : '#36363d'} role="menu" style={{ width, maxHeight: Math.min(480, (up ? by.top : room + 16) - 20) }}>{children}</Squircle>
      </motion.div>
    </div>, document.body);
}
const MenuItem = ({ icon, on, children, ...rest }) => (
  <Squircle as="button" type="button" radius={8} className="m-item" role={on === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={on} {...rest}>
    {icon && <Icon icon={icon} size={17} />}
    {on !== undefined && <span className="dv-tick">{on && <Icon icon={Tick02Icon} size={15} stroke={2.4} />}</span>}
    <span className="lbl">{children}</span>
  </Squircle>
);
const Dots = ({ name, onMenu }) => <button type="button" className="dv-dots" aria-label={`More for ${name || 'this game'}`} title="More" aria-haspopup="menu" onClick={(e) => onMenu(e.currentTarget.getBoundingClientRect())}><Icon icon={MoreHorizontalIcon} size={17} /></button>;
// a yellow triangle, saying what's wrong when it's pointed at
const SIGN = Alert02Icon.map(([tag, a], i) => [tag, { ...a, ...(i ? { stroke: '#17181d', strokeWidth: 2 } : { fill: 'currentColor' }) }]);
function Warning({ list }) {
  const light = useLight();
  const [by, setBy] = useState(null);
  // (tapped, it shows for a few seconds)
  const [tapped, setTapped] = useState(false);
  useEffect(() => { if (!by || !tapped) return undefined; const t = setTimeout(() => { setBy(null); setTapped(false); }, 3500); return () => clearTimeout(t); }, [by, tapped]);
  const tap = (e) => { if (window.matchMedia('(hover: hover)').matches) return; e.stopPropagation(); setTapped(true); setBy(e.currentTarget.getBoundingClientRect()); };
  return (
    <span className="dv-warn" onClick={tap} role="img" aria-label={list.join(', ')} onPointerEnter={(e) => e.pointerType !== 'touch' && setBy(e.currentTarget.getBoundingClientRect())} onPointerLeave={(e) => e.pointerType !== 'touch' && setBy(null)}>
      <HugeiconsIcon icon={SIGN} size={17} />
      {createPortal(
        <AnimatePresence>
          {by && (
            <motion.div className="dv-tip dv-menu" style={{ top: by.top + by.height / 2, y: '-50%', ...(by.right + 250 > window.innerWidth ? { right: window.innerWidth - by.left + 8 } : { left: by.right + 8 }) }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }}>
              <Squircle radius={10} border={light ? '#e3e3e8' : '#36363d'} className="dv-tip-in">{list.length > 1 && <p>Before you publish</p>}<ul>{list.map((x) => <li key={x}>{x}</li>)}</ul></Squircle>
            </motion.div>
          )}
        </AnimatePresence>, document.body)}
    </span>
  );
}
// a game in a list
const GameRow = ({ d, game, says, wrong, at, open, onPick, onMenu, onDelete }) => (
  <div className={`dv-item${d.remove ? ' gone' : ''}${open ? ' open' : ''}`} onContextMenu={onMenu && ((e) => { e.preventDefault(); onMenu({ top: e.clientY, bottom: e.clientY, left: e.clientX }); })}>
    <Squircle as="button" type="button" radius={8} className="dv-row" aria-current={at} onClick={onPick}>
      <Pic d={d} game={game} size={22} />
      <span className="dv-name">{d.name || 'New game'}</span>
      {wrong ? <Warning list={wrong} /> : says && <small>{says}</small>}
    </Squircle>
    {onDelete ? <button type="button" className="dv-dots" aria-label={`Delete ${d.name || 'this game'}`} title="Delete" aria-haspopup="dialog" onClick={(e) => onDelete(e.currentTarget.getBoundingClientRect())}><Icon icon={Delete02Icon} size={16} /></button> : onMenu && <Dots name={d.name} onMenu={onMenu} />}
  </div>
);
const state = (d) => (d.remove ? 'Removing' : d.slug ? 'Edited' : 'Ready');
// a heading that folds away what's under it
const Fold = ({ name, count, open, onToggle, children }) => (
  <section>
    <button type="button" className="dv-fold" aria-expanded={open} onClick={onToggle}><Icon icon={open ? ArrowDown01Icon : ArrowRight01Icon} size={14} /><span className="lbl">{name}</span><span className="lbl">{count}</span></button>
    {open && children}
  </section>
);

// a long list, drawing only the rows that are in view
function Rows({ items, children }) {
  const el = useRef(null), again = useRef(null);
  const [[from, to], setView] = useState([0, 40]);
  useLayoutEffect(() => {
    const box = el.current.closest('.dv-scroll');
    const look = () => {
      const tall = el.current.offsetHeight / (items.length || 1) || 36, top = box.getBoundingClientRect().top - el.current.getBoundingClientRect().top;
      const a = Math.max(0, Math.floor(top / tall / 8) * 8 - 8), b = Math.max(0, Math.ceil((top + box.clientHeight) / tall / 8) * 8 + 16);
      setView((v) => (v[0] === a && v[1] === b ? v : [a, b]));
    };
    look();
    again.current = look;
    const ro = new ResizeObserver(look);
    ro.observe(box);
    box.addEventListener('scroll', look, { passive: true });
    return () => { ro.disconnect(); box.removeEventListener('scroll', look); };
  }, [items]);
  useLayoutEffect(() => again.current?.());      // (things above it may have moved it)
  return <div className="dv-rows" ref={el} style={{ '--n': items.length }}><div style={{ '--from': from }}>{items.slice(from, to).map(children)}</div></div>;
}

/* ---------- left: the games ---------- */
const FILTERS = [
  ['cats', 'No genre', (g) => !genresOf(g.categories).length],
  ['about', 'No description', (g) => !g.description],
  ['icon', 'No icon', (g) => !g.icon],
  ['banner', 'No banner', (g) => !g.banner],
];
function Games({ list, drafts, at, menu, onPick, onAdd, onDelete, onMenu, find, me, onLet }) {
  const [text, setText] = useState('');
  const [closed, setClosed] = useState(false);   // what's not published
  const [open, setOpen] = useState(false);       // everything that's already here
  const [filter, setFilter] = useState([]);      // what's checked: names from FILTERS, and genres
  const [choosing, setChoosing] = useState(null);
  const [sure, setSure] = useState('');
  const [searching, setSearching] = useState(false);
  const wide = searching || !!text;
  const looking = !!text.trim() || filter.length > 0;
  const genres = genresOf(list.categories), specials = specialOf(list.categories);
  const test = useCallback((g) => {
    const lacks = FILTERS.filter((f) => filter.includes(f[0])), kinds = filter.filter((x) => !FILTERS.some((f) => f[0] === x));
    return (!lacks.length || lacks.some((f) => f[2](g))) && (!kinds.length || kinds.some((c) => g.categories.includes(c)));
  }, [filter]);
  const found = useMemo(() => (text.trim() ? search(list, text) : list.games).filter(test), [list, text, test]);
  const bySlug = useMemo(() => Object.fromEntries(list.games.map((g) => [g.slug, g])), [list]);
  const mine = drafts.filter((d) => d.name.toLowerCase().includes(text.trim().toLowerCase()) && test({ categories: d.cats, description: d.about, icon: d.pic || bySlug[d.slug]?.icon, banner: bannerOf(d, bySlug[d.slug]) }));
  const rest = useMemo(() => found.filter((g) => !drafts.some((d) => d.slug === g.slug)), [found, drafts]);
  const tick = (k, name) => <MenuItem key={k} on={filter.includes(k)} onClick={() => setFilter(filter.includes(k) ? filter.filter((x) => x !== k) : [...filter, k])}>{name}</MenuItem>;
  useEffect(() => {
    if (!choosing) return undefined;
    const esc = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setChoosing(null); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [choosing]);
  return (
    <aside className="dv-left" aria-label="Games">
      <div className={`dv-find${wide ? ' wide' : ''}`}>
        <Tool icon={FilterIcon} name={filter.length ? `Filter, ${filter.length} on` : 'Filter'} tabIndex={wide ? -1 : 0} aria-pressed={filter.length > 0} aria-haspopup="menu" aria-expanded={!!choosing} onClick={(e) => setChoosing(e.currentTarget.getBoundingClientRect())} />
        <Squircle as="label" radius={17} className="dv-search">
          <Icon icon={Search01Icon} size={16} />
          <input ref={find} value={text} onChange={(e) => setText(e.target.value)} onFocus={() => setSearching(true)} onBlur={() => setSearching(false)} placeholder="Search" aria-label="Search games" spellCheck={false} />
          {wide && <button type="button" aria-label="Clear" onPointerDown={(e) => e.preventDefault()} onClick={() => { setText(''); find.current?.blur(); }}><Icon icon={Cancel01Icon} size={15} /></button>}
        </Squircle>
        <Tool icon={PlusSignIcon} name="Add game (N)" size={19} tabIndex={wide ? -1 : 0} onClick={onAdd} />
        <AnimatePresence>
          {choosing && (
            <Menu by={choosing} width={200} onClose={() => setChoosing(null)}>
              {FILTERS.map(([k, name]) => tick(k, name))}
              <div className="m-line" />
              {genres.map((c) => tick(c, label(c)))}
              {specials.length > 0 && <div className="m-line" />}
              {specials.map((c) => tick(c, label(c)))}
              {filter.length > 0 && <div className="dv-clear"><MenuItem icon={Cancel01Icon} onClick={() => { setFilter([]); setChoosing(null); }}>Clear</MenuItem></div>}
            </Menu>
          )}
        </AnimatePresence>
      </div>
      <div className="dv-scroll">
        {me.waiting?.map((name) => (
          <div key={name} className="dv-let">
            <p>{name} wants to add games. Only let them in if you’re sure it’s them.</p>
            <DvButton onClick={() => (sure === name ? onLet(name) : setSure(name))}>{sure === name ? 'Yes, let them in' : 'Let in'}</DvButton>
          </div>
        ))}
        {mine.length > 0 && (
          <Fold name="Unpublished" count={mine.length} open={!closed} onToggle={() => setClosed(!closed)}>
            {mine.map((d) => <GameRow key={d.id} d={d} game={bySlug[d.slug]} says={state(d)} wrong={problem(d, drafts, list)} at={at === d.id} open={menu === d.id} onPick={() => onPick(d.id)} onMenu={(by) => onMenu(d.id, by)} onDelete={d.slug ? undefined : (by) => onDelete(d.id, by)} />)}
          </Fold>
        )}
        <Fold name="On Julio’s" count={rest.length} open={open || looking} onToggle={() => setOpen(!open)}>
          <Rows items={rest}>{(g) => <GameRow key={g.slug} d={g} game={g} at={at === `game:${g.slug}`} open={menu === `game:${g.slug}`} onPick={() => onPick(`game:${g.slug}`)} onMenu={(by) => onMenu(`game:${g.slug}`, by)} />}</Rows>
        </Fold>
      </div>
    </aside>
  );
}

/* ---------- middle: the game, playing ---------- */
function Stage({ d, game, again, over, onAdd, onFiles }) {
  const room = useRef(null), file = useRef(null);
  const [[W, H], setBox] = useState([0, 0]);
  const [shown, setShown] = useState(null);
  useLayoutEffect(() => {
    const el = room.current;
    const ro = new ResizeObserver(() => setBox([el.clientWidth, el.clientHeight]));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // (typing, and stepping through games, get a moment to settle)
  const code = d?.code || game?.code || '', slug = game?.slug;
  useEffect(() => {
    const made = code.trim() ? gamePage(code) : null;
    const t = setTimeout(() => setShown(made?.html ? { srcDoc: made.html } : !made && slug ? { src: `/games/${slug}/index.html` } : null), 350);
    return () => clearTimeout(t);
  }, [code, slug]);
  // fills the space, drawn as if on a whole screen
  const k = Math.min(1, W / 1280), w = W / k, h = H / k;
  return (
    <div className="dv-stage" ref={room}>
      {d?.remove ? <p>{d.name} comes off Julio’s when you publish.</p> : d ? k > 0 && (
        <div className="dv-frame">
          {shown ? <iframe key={`${shown.src || shown.srcDoc}${again}`} {...shown} title="Preview" allow="autoplay; fullscreen; gamepad" sandbox={SANDBOX} ref={(el) => keepSandboxed(el, () => setShown((x) => x && { ...x }))} style={{ width: w, height: h, transform: `scale(${k})` }} /> : <p>Your game plays here</p>}
        </div>
      ) : (
        <div className="dv-start">
          <h2>Add some games</h2>
          <p>Paste a game’s code or a list of links. You can also drop in icons and HTML files.</p>
          <DvButton onClick={onAdd}>New game</DvButton>
          <DvButton onClick={() => file.current.click()}>Choose files</DvButton>
          <input ref={file} type="file" multiple accept="image/*,.html,.htm" hidden onChange={(e) => { onFiles([...e.target.files]); e.target.value = ''; }} />
        </div>
      )}
      {over && <div className="dv-over"><span className="lbl">Drop to add</span></div>}
    </div>
  );
}

/* ---------- right: its details ---------- */
// the code's own colours
const TOKENS = /(<!--[\s\S]*?(?:-->|$)|\/\*[\s\S]*?(?:\*\/|$)|(?<!:)\/\/[^\n]*)|(<\/?[a-z!][\w-]*|\/?>)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(const|let|var|function|return|if|else|for|while|new|class|import|export|true|false|null)\b/gi;
const KINDS = ['note', 'tag', 'text', 'word'];
function paint(code) {
  const out = [];
  let i = 0;
  for (const m of code.matchAll(TOKENS)) {
    if (m.index > i) out.push(code.slice(i, m.index));
    const kind = KINDS[m.slice(1).findIndex((x) => x !== undefined)];
    out.push(<span key={m.index} className={`c-${kind}`}>{m[0]}</span>);
    i = m.index + m[0].length;
  }
  out.push(code.slice(i));
  return out;
}
const numbers = (code) => Array.from({ length: code.split('\n').length }, (_, i) => i + 1).join('\n');
// the pages made here around a link
const LINKED = /^<!DOCTYPE html>\n<html lang="en">\n<head><script src="\/bridge\.js"><\/script>[^]{0,600}<body>\n<iframe src="([^"]+)" allow="autoplay; fullscreen; gamepad; clipboard-write"><\/iframe>\n<\/body>/;
const linkLike = (x) => !!x && !x.includes('<') && !x.trim().includes('\n');

function Code({ d, game, onChange }) {
  const [base, setBase] = useState('');          // what's on Julio's now
  const [typed, setTyped] = useState(null);      // what's being typed
  const [kind, setKind] = useState(null);        // what was picked, code or link
  const [from, setFrom] = useState(null);        // where the big editor grew from
  const box = useRef(null), field = useRef(null);
  const slug = game?.slug;
  const mine = game?.code;
  useEffect(() => {
    if (mine) { setBase(mine); return undefined; }
    if (!slug) return undefined;
    let stop = false;
    fetch(`/games/${slug}/index.html`, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : '')).then((x) => { if (!stop && !x.includes("<title>Julio's")) setBase(LINKED.exec(x)?.[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&') || x); }).catch(() => {});
    return () => { stop = true; };
  }, [slug, mine]);
  useEffect(() => { setKind((k) => (typed === null ? null : k)); }, [d.code]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = typed ?? (d.code || base);
  const now = kind || (linkLike(value) ? 'link' : 'code');
  const text = !value || typed !== null || (linkLike(value) ? 'link' : 'code') === now ? value : '';
  const error = typed === null && d.code.trim() && gamePage(d.code).error;
  const set = (x) => { setTyped(x); onChange({ code: x.trim() === base.trim() ? '' : x }); };
  // (named after its code once that's all there)
  const settle = () => { if (typed?.trim() && !d.name && !d.slug) onChange({ name: nameFromCode(typed) }); setTyped(null); };
  const write = (e) => {
    const x = e.target.value;
    setKind(now);
    set(x);
    // pasted: it's all there, so it can settle into its box
    if (e.nativeEvent.inputType === 'insertFromPaste' && x.trim()) { setKind(linkLike(x) ? 'link' : 'code'); if (!d.name && !d.slug) onChange({ name: nameFromCode(x) }); field.current?.blur(); }
  };
  const done = () => { setFrom(null); settle(); requestAnimationFrame(() => box.current?.focus({ preventScroll: true })); };
  const lines = text.split('\n');
  return (
    <>
      <Segments name="Code or link" value={now} onChange={(k) => { setTyped(null); setKind(k); }} options={[['code', 'Code'], ['link', 'Link']]} />
      {now === 'link' ? <Squircle as="input" key="link" ref={field} radius={10} type="text" inputMode="url" data-code="" className="dv-input" value={text} placeholder="https://" aria-label="Link" autoComplete="off" autoCapitalize="off" spellCheck={false} onFocus={(e) => e.target.select()} onChange={write} onBlur={settle} onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }} />
        : text.trim() && (typed === null || from) ? (
          <Squircle as="button" type="button" key="box" ref={box} radius={10} className={`dv-code${lines.length > 7 ? ' more' : ''}`} aria-label="Edit the code" onClick={() => setFrom(box.current.getBoundingClientRect())}>
            <span className="dv-code-in">
              <span className="dv-nums">{numbers(lines.slice(0, 12).join('\n'))}</span>
              <code>{paint(lines.slice(0, 12).map((l) => l.slice(0, 90)).join('\n'))}</code>
            </span>
            <span className="dv-grow"><Icon icon={ArrowExpand01Icon} size={14} /></span>
          </Squircle>
        ) : <Squircle as="textarea" key="code" ref={field} radius={10} data-code="" className="dv-input dv-code-new" value={text} placeholder="Paste the game’s code" aria-label="Code" autoComplete="off" autoCapitalize="off" spellCheck={false} onFocus={() => setTyped(text)} onChange={write} onBlur={settle} />}
      {error && <p className="dv-says">{error}</p>}
      {createPortal(<AnimatePresence>{from && <CodeEditor key="editor" from={from} text={text} set={set} onClose={done} />}</AnimatePresence>, document.body)}
    </>
  );
}
// the code box, grown over everything
function CodeEditor({ from, text, set, onClose }) {
  const area = useRef(null), shut = useRef(onClose);
  shut.current = onClose;
  const [[W, H], setRoom] = useState([window.innerWidth, window.innerHeight]);
  useEffect(() => {
    const fit = () => setRoom([window.innerWidth, window.innerHeight]);
    window.addEventListener('resize', fit);
    area.current.focus({ preventScroll: true });
    const esc = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); shut.current(); } };
    window.addEventListener('keydown', esc, true);
    area.current.setSelectionRange(0, 0);
    return () => { window.removeEventListener('resize', fit); window.removeEventListener('keydown', esc, true); };
  }, []);
  const width = Math.min(960, W - 32), height = Math.min(720, H - 32);
  const small = { left: from.left, top: from.top, width: from.width, height: from.height };
  // (colouring a huge game as it's typed would be slow)
  const inked = useMemo(() => (text.length < 40_000 ? paint(text) : text), [text]);
  const nums = useMemo(() => numbers(text), [text]);
  const plain = text.length > 200_000;
  return (
    <div className="dv-modal" onPaste={(e) => e.stopPropagation()}>
      <motion.div className="dv-dim" onPointerDown={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.div className="dv-big" role="dialog" aria-modal="true" aria-label="Code" initial={small} animate={{ left: (W - width) / 2, top: (H - height) / 2, width, height }} exit={{ ...small, opacity: [1, 1, 0] }} transition={{ type: 'spring', stiffness: 420, damping: 38 }}>
        <Squircle radius={14} className="dv-big-in">
          <header><span className="lbl">Code</span><DvButton className="strong" onClick={onClose}>Done</DvButton></header>
          <div className="dv-src">
            {!plain && <pre className="dv-nums" aria-hidden="true">{nums}</pre>}
            <div className="dv-lay">
              {!plain && <pre aria-hidden="true">{inked}{'\n'}</pre>}
              <textarea ref={area} className={plain ? 'plain' : ''} value={text} aria-label="Code" wrap="off" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={(e) => set(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); } }} />
            </div>
          </div>
        </Squircle>
      </motion.div>
    </div>
  );
}
// a property's name, with a plus to add one
const Head = ({ name, label: does, onAdd }) => <div className="dv-head"><h3>{name}</h3>{onAdd && <Tool icon={PlusSignIcon} name={does} size={16} onClick={onAdd} />}</div>;
function Details({ d, game, list, wrong, onChange, onHold, onNote }) {
  const file = useRef(null), name = useRef(null), words = useRef(null);
  const cats = genresOf(d.cats);
  const flip = (c) => onChange((x) => ({ cats: x.cats.includes(c) ? x.cats.filter((y) => y !== c) : [...x.cats, c] }));
  const [about, setAbout] = useState(!!d.about);
  // the special genres stay tucked away unless this game has one
  const [special, setSpecial] = useState(() => specialOf(d.cats).length > 0);
  useEffect(() => { if (specialOf(d.cats).length) setSpecial(true); }, [d.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [hot, setHot] = useState(false);         // a picture's being held over the icon
  useEffect(() => { if (!d.slug && !d.name && window.matchMedia('(hover: hover)').matches) name.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const takeIcon = async (f) => { if (!f) return; try { onChange({ pic: await readIcon(f) }); } catch { onNote('That picture couldn’t be opened. Try a JPG or PNG.'); } };
  return (
    <aside className="dv-right" aria-label="Details">
      <div className="dv-scroll">
        <div className="dv-who">
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { takeIcon(e.target.files[0]); e.target.value = ''; }} />
          <button type="button" className={hot ? 'hot' : ''} disabled={d.remove} aria-label="Change the icon" title="Click, or drop a picture here" onClick={() => file.current.click()}
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); onHold(); setHot(true); }} onDragLeave={() => setHot(false)}
            onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onHold(); setHot(false); const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/')); if (f) takeIcon(f); else onNote('Drop a picture here for the icon'); }}><Pic d={d} game={game} size={44} /></button>
          <input ref={name} className="dv-title" value={d.name} disabled={d.remove} maxLength={60} placeholder="Name" aria-label="Name" autoComplete="off" spellCheck={false} onChange={(e) => onChange({ name: e.target.value })} />
          {wrong && <Warning list={wrong} />}
        </div>
        {!d.remove && (
          <>
            <section><Code d={d} game={game} onChange={onChange} /></section>
            <section>
              <Head name="Genre" />
              <div className="dv-chips">
                {genresOf(list.categories).map((c) => <Squircle as="button" radius={14} type="button" key={c} aria-pressed={cats.includes(c)} className="dv-chip" onClick={() => flip(c)}><span className="lbl">{label(c)}</span></Squircle>)}
                {specialOf(list.categories).length > 0 && (
                  <Squircle as="button" radius={14} type="button" className={`dv-chip dv-special${special ? ' open' : ''}${specialOf(d.cats).length ? ' has' : ''}`} aria-expanded={special} title={special ? 'Hide special genres' : 'Special genres'}
                    onClick={() => setSpecial(!special)}><Icon icon={SparklesIcon} size={14} /><span className="lbl">Special</span><Icon icon={ArrowDown01Icon} size={13} className="dv-special-arrow" /></Squircle>
                )}
                <AnimatePresence initial={false}>
                  {special && specialOf(list.categories).map((c, k) => (
                    <Squircle as={motion.button} radius={14} type="button" key={c} aria-pressed={d.cats.includes(c)} className="dv-chip dv-chip-special" onClick={() => flip(c)}
                      initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 520, damping: 32, delay: k * 0.04 } }} exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}>
                      <span className="lbl">{label(c)}</span>
                    </Squircle>
                  ))}
                </AnimatePresence>
              </div>
            </section>
            <Banner d={d} game={game} onChange={onChange} onHold={onHold} onNote={onNote} />
            <section>
              <Head name="Description" label="Add description" onAdd={about ? null : () => { setAbout(true); requestAnimationFrame(() => words.current?.focus()); }} />
              {about && <Squircle as="textarea" ref={words} radius={6} className="dv-input dv-about" value={d.about} maxLength={1000} placeholder="What it is and how to play" aria-label="Description" onChange={(e) => onChange({ about: e.target.value })} />}
            </section>
          </>
        )}
      </div>
    </aside>
  );
}

// The wide picture the Featured card shows when this game is featured (without one,
// the card blows up its icon). Click it or drop a picture on it to change it.
function Banner({ d, game, onChange, onHold, onNote }) {
  const file = useRef(null);
  const [hot, setHot] = useState(false);
  const src = bannerOf(d, game);
  const take = async (f) => { if (!f) return; try { onChange({ banner: await readBanner(f) }); } catch { onNote('That picture couldn’t be opened. Try a JPG or PNG.'); } };
  const choose = () => file.current.click();
  const drag = {
    onDragOver: (e) => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); e.stopPropagation(); onHold(); setHot(true); },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHot(false); },
    onDrop: (e) => { e.preventDefault(); e.stopPropagation(); onHold(); setHot(false); const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/')); if (f) take(f); else onNote('Drop a picture here for the banner'); },
  };
  return (
    <section className="dv-banner-sec" {...drag}>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { take(e.target.files[0]); e.target.value = ''; }} />
      <Head name="Banner" label="Add banner" onAdd={src ? null : choose} />
      {src ? (
        <div className={`dv-banner${hot ? ' hot' : ''}`}>
          <Squircle as="button" type="button" radius={10} className="dv-banner-pic" aria-label="Change the banner" title="Click, or drop a picture here" onClick={choose}>
            <img src={src} alt="" draggable={false} />
          </Squircle>
          <button type="button" className="dv-banner-x" aria-label="Remove the banner" title="Remove" onClick={() => onChange({ banner: game?.banner ? false : null })}><Icon icon={Cancel01Icon} size={14} /></button>
        </div>
      ) : hot && <Squircle radius={10} className="dv-banner-pic dv-banner-drop"><span className="lbl">Drop for the banner</span></Squircle>}
    </section>
  );
}

/* ---------- putting it all on the site ---------- */
function Publish({ drafts, list, sent, open, setOpen, connected, onPublish, onPick, onSeen }) {
  const [busy, setBusy] = useState(false);
  const [oops, setOops] = useState('');
  const light = useLight();
  const checked = drafts.map((d) => ({ d, wrong: problem(d, drafts, list) }));
  const going = checked.filter((x) => !x.wrong).map((x) => x.d);
  const stuck = checked.length - going.length;
  const bySlug = Object.fromEntries(list.games.map((g) => [g.slug, g]));
  useEffect(() => { if (!open) setOops(''); }, [open]);
  const go = async () => {
    if (busy) return;
    setBusy(true); setOops('');
    const no = await onPublish(going);
    setBusy(false);
    setOops(no);
  };
  const n = sent ? sent.games.length + sent.gone.length : 0;
  const games = (x) => `${x} ${x === 1 ? 'game' : 'games'}`;
  return (
    <>
      <DvButton className={drafts.length ? 'strong' : ''} disabled={!drafts.length && !sent} aria-expanded={open} onClick={() => setOpen(!open)}>{sent && !drafts.length ? (sent.live ? 'Live' : 'Going live…') : `Publish${drafts.length ? ` ${drafts.length}` : ''}`}</DvButton>
      {open && (drafts.length > 0 || sent) && (
        <>
          <div className="dv-shade" onClick={() => !busy && setOpen(false)} />
          <div className="dv-drop">
            <Squircle radius={14} border={light ? '#e3e3e8' : '#36363d'} className="dv-sheet" role="dialog" aria-label="Publish">
              {sent && (
                <div className="dv-sent" role="status">
                  <span>{sent.live ? `${games(n)} live` : `${games(n)} going live, about 2 minutes`}</span>
                  {sent.live && <DvButton onClick={() => { onSeen(); if (!drafts.length) setOpen(false); }}>Done</DvButton>}
                </div>
              )}
              {drafts.length > 0 && (
                <>
                  <div className="dv-list">{checked.map(({ d, wrong }) => <GameRow key={d.id} d={d} game={bySlug[d.slug]} says={state(d)} wrong={wrong} onPick={() => onPick(d.id)} />)}</div>
                  <footer>
                    {oops || !connected ? <p className="wrong" role="alert">{oops || 'GitHub isn’t connected yet.'}</p>
                      : stuck > 0 && going.length > 0 && <p>{stuck} not ready</p>}
                    <DvButton className="strong wide" disabled={busy || !going.length || !connected} onClick={go}>{busy ? 'Publishing…' : !going.length ? 'Nothing ready' : `Publish ${games(going.length)}`}</DvButton>
                  </footer>
                </>
              )}
            </Squircle>
          </div>
        </>
      )}
    </>
  );
}
