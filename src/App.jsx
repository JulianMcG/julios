import { Suspense, lazy, memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import Nav from './components/Nav.jsx';
import { PlayerContext } from './components/GameCard.jsx';
import Explore from './pages/Explore.jsx';
import ForYou from './pages/ForYou.jsx';
import Search from './pages/Search.jsx';
import NotFound from './pages/NotFound.jsx';
import Legal from './pages/Legal.jsx';
import Player from './player/Player.jsx';
import Toasts from './components/Toast.jsx';
import Welcome from './components/Welcome.jsx';
import { inCategory, useGames } from './data.js';
import { cameBack, navigate, useRoute } from './router.js';
import { useStore } from './store.js';
import { setPlaying, unseen, useFriends } from './friends.js';
import { DEVS } from './names.js';
import { emulation, isEmulation, markAdded, refreshEmulations } from './emulations.js';
import Arrival from './components/Arrival.jsx';
import { useSettings } from './theme.js';
import { PageShown } from './pageShown.js';
import { genreTitle } from './seoPages.js';
import './panel.css';

// (only developers open these: they download when they're opened, not with the site)
const Dev = lazy(() => import('./pages/Dev.jsx'));
const HeaderLab = lazy(() => import('./pages/HeaderLab.jsx'));
const ToastLab = lazy(() => import('./pages/ToastLab.jsx'));


export default function App() {
  const data = useGames();
  const route = useRoute();
  // (each on its own: the whole app doesn't draw again every time play time or history is saved)
  const user = useStore((s) => s.user);
  const navPosition = useStore((s) => s.navPosition);
  const calm = useStore((s) => s.calm);
  useSettings();
  const [player, setPlayer] = useState(null); // { slug, rect, closing }
  const [arrival, setArrival] = useState(null); // a game just added in Julio's Emulator, flying to its card
  // a game from the catalogue, or one of theirs in Julio's Emulator (see emulations.js)
  const find = (slug) => data?.bySlug[slug] || emulation(slug);

  // The page shown behind the player is the last non-player route.
  const base = useRef(route.page === 'play' ? { page: 'home' } : route);
  if (route.page !== 'play') base.current = route;
  const page = base.current;

  // nothing at this address: not a page, or not yours to see
  const missing = page.page === 'missing' || (page.page === 'dev' && !DEVS.includes(user?.username?.toLowerCase()))
    || (page.page === 'explore' && page.category && page.category !== 'all' && page.category !== 'new' && data && !inCategory(data, page.category).length);
  const tab = missing ? 'missing' : page.page === 'dev' ? 'dev' : page.page === 'legal' ? 'legal' : page.page === 'search' ? 'search' : page.page === 'explore' || !user ? 'explore' : 'foryou';

  const pageKey = tab + (page.category ? `/${page.category}` : '') + (page.doc ? `/${page.doc}` : '');

  // Pages you've been to stay built, just hidden, so going back to one is instant
  // instead of building it again (hundreds of icons). Anything that moves on a page
  // already stops when it's off screen, hidden included. The main tabs are also
  // built ahead of time, a little at a time, once the page you opened has settled.
  // The last few are kept.
  const KEEP = 5;
  const kept = useRef(new Map());          // pageKey -> the page as it was last shown
  const keeps = tab === 'foryou' || tab === 'explore' || tab === 'search';
  let built = false;                      // (this page is still there as it was left)
  if (keeps) {
    const was = kept.current.get(pageKey);
    const same = was && was.page.category === page.category && (was.page.q || '') === (page.q || '');
    built = !!same;
    kept.current.delete(pageKey);
    kept.current.set(pageKey, same ? was : { tab, page });
    while (kept.current.size > KEEP) kept.current.delete(kept.current.keys().next().value);
  }
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    if (!data || warm) return undefined;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
    const stop = window.cancelIdleCallback || clearTimeout;
    const id = idle(() => startTransition(() => setWarm(true)), { timeout: 2500 });
    return () => stop(id);
  }, [data, warm]);
  if (warm) {
    const ahead = [...(user ? ['foryou'] : []), 'explore', 'search'];
    for (const t of ahead) if (!kept.current.has(t) && kept.current.size < KEEP) kept.current.set(t, { tab: t, page: { page: t === 'foryou' ? 'home' : t } });
  }
  // A page opened from a link starts at the top. One you went back (or forward) to is
  // where you left it, as it was kept (say Explore, back from a row's See all).
  const scrolls = useRef(new Map());       // pageKey -> how far down it was
  const shownKey = useRef(pageKey);
  useEffect(() => {
    const keep = () => scrolls.current.set(shownKey.current, window.scrollY);
    window.addEventListener('scroll', keep, { passive: true });
    return () => window.removeEventListener('scroll', keep);
  }, []);
  const wasBuilt = useRef(built);
  wasBuilt.current = built;
  useLayoutEffect(() => {
    shownKey.current = pageKey;
    window.scrollTo(0, (cameBack() && wasBuilt.current && scrolls.current.get(pageKey)) || 0);
  }, [pageKey]);
  // (a tab you can't see any more, like For You after signing out, goes)
  if (!user) kept.current.delete('foryou');
  const pages = [...kept.current.entries()].sort(([a], [b]) => (a < b ? -1 : 1));   // (a steady order, so nothing remounts)

  // Opening by URL (deep link / forward button) and closing by back button.
  // (the address the site was opened at, from a link or a refresh: that game is just there, with no opening motion)
  const direct = useRef(route.page === 'play');
  useEffect(() => {
    if (route.page === 'play' && (!player || player.slug !== route.slug)) {
      // a game picked from inside the player swaps in place
      setPlayer({ slug: route.slug, rect: null, swap: !!player && !player.closing, direct: direct.current && !player });
    } else if (route.page !== 'play' && player && !player.closing) {
      setPlayer(find(player.slug) ? { ...player, closing: true } : null);      // (a missing game has no closing to do)
    }
  }, [route.page, route.slug]); // eslint-disable-line react-hooks/exhaustive-deps


  const openGame = useCallback((slug, rect) => {
    direct.current = false;
    setPlayer({ slug, rect: rect || null });
    navigate(`/play/${encodeURIComponent(slug)}`, { state: { fromApp: true } });
  }, []);

  const closePlayer = useCallback(() => {
    if (window.history.state?.fromApp) window.history.back();
    else {
      const b = base.current;
      navigate(b.page === 'explore' ? `/explore${b.category ? `/${b.category}` : ''}` : b.page === 'search' ? '/search' : b.page === 'dev' ? '/dev' : b.page === 'legal' ? `/${b.doc}` : '/');
    }
  }, []);

  useEffect(() => {
    if (!player) return;
    const onKey = (e) => { if (e.key === 'Escape' && !document.fullscreenElement) closePlayer(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [player, closePlayer]);

  const ctx = useMemo(() => ({ openGame }), [openGame]);
  const game = player && find(player.slug);

  // what friends see you playing (one of your own emulated games shows as Julio's Emulator)
  const on = game && !player.closing ? game.slug : null;
  useEffect(() => { setPlaying(on && (game.counts || on)); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps

  // Julio's Emulator, in the player: a game dropped into it takes you back to For You,
  // where it waits in My Emulations; Play on its list opens one of yours in its place
  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.data?.julios !== true) return;
      const { type, id } = e.data;
      if (typeof id !== 'string' || !/^[a-z0-9]+$/.test(id)) return;
      refreshEmulations();
      if (type === 'emulation-added') {
        // where the emulator left its icon, on this page
        const frame = [...document.querySelectorAll('iframe')].find((f) => f.contentWindow === e.source);
        const box = frame?.getBoundingClientRect();
        const f = e.data.from;
        const ok = box && f && ['x', 'y', 'w', 'h', 'r'].every((k) => Number.isFinite(f[k]));
        const g = emulation(`emu-${id}`);
        if (ok && g) setArrival({ slug: g.slug, icon: g.icon, from: { x: box.left + f.x, y: box.top + f.y, w: f.w, h: f.h, r: f.r } });
        else markAdded(`emu-${id}`);
        if (window.history.state?.fromApp && base.current.page === 'home') window.history.back();
        else navigate('/', { replace: true });
      } else if (type === 'emulation-open' && isEmulation(`emu-${id}`)) {
        navigate(`/play/emu-${id}`, { replace: true, state: window.history.state });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // tab title: "(3) <game> - Julio's" while playing, otherwise "(3) Julio's"; the number is unread notifications
  // (the page's own <title>, the one search engines read, is set in scripts/seo.js; the tab switches to these once the app runs, as on game pages)
  const friends = useFriends();
  const unread = friends.ready ? unseen(friends) : 0;
  // a name like "Territorial.io" reads as a web address, and Chrome then shows the site's own
  // address in the tab instead of the title, so in the tab the dot becomes a space ("Territorial io")
  const gameName = on ? game.name.replace(/\.(?=\w)/g, ' ') : null;
  // (a genre's own page keeps the title its page opened with: see genreTitle)
  const genre = !missing && tab === 'explore' && page.category ? page.category : null;
  useEffect(() => {
    document.title = `${unread ? `(${unread}) ` : ''}${gameName ? `${gameName} - Julio's` : genre ? genreTitle(genre) : 'Julio\'s'}`;
  }, [unread, gameName, genre]);

  if (!data) return <div className="boot" />;
  if (route.page === 'header') return <Suspense fallback={null}><HeaderLab data={data} /></Suspense>;
  if (route.page === 'toasts') return <Suspense fallback={null}><ToastLab data={data} /><Toasts /></Suspense>;

  return (
    <MotionConfig reducedMotion={calm ? 'always' : 'user'}>
      <PlayerContext.Provider value={ctx}>
        <div className={tab === 'dev' ? 'app' : `app nav-pos-${navPosition}`}>
          {/* the developer panel is a workspace of its own */}
          {tab !== 'dev' && <Nav active={tab} position={navPosition} />}
          <main className="pages">
            {pages.map(([key, p]) => <Page key={key} tab={p.tab} page={p.page} data={data} user={user} hidden={key !== pageKey} />)}
            {!keeps && <Page key={pageKey} tab={tab} page={page} data={data} user={user} hidden={false} />}
          </main>
        </div>
        {player && game && (
          <Player
            key={player.slug}
            game={game}
            fromRect={player.rect}
            swap={!!player.swap}
            direct={!!player.direct}
            onSwitch={(slug) => navigate(`/play/${encodeURIComponent(slug)}`, { replace: true, state: window.history.state })}
            closing={!!player.closing}
            onClosed={() => { direct.current = false; setPlayer(null); }}
            onNavigate={(path) => navigate(path)}
          />
        )}
        {arrival && <Arrival key={arrival.slug} arrival={arrival} onDone={() => setArrival(null)} />}
        <Toasts />
        {tab !== 'dev' && <Welcome playing={route.page === 'play'} />}
        {player && !game && <NotFound over says="That game isn’t available." />}
      </PlayerContext.Provider>
    </MotionConfig>
  );
}

// One page. Kept pages that are hidden don't draw again when something else changes.
const Page = memo(function Page({ tab: t, page: p, data, user, hidden }) {
  return (
    <PageShown.Provider value={!hidden}>
    <div className="page" hidden={hidden}>
      {t === 'foryou' && <ForYou data={data} />}
      {t === 'explore' && <Explore data={data} category={p.category} />}
      {t === 'missing' && <NotFound data={data} />}
      {t === 'legal' && <Legal doc={p.doc} />}
      {t === 'dev' && <Suspense fallback={null}><Dev who={user.username.toLowerCase()} /></Suspense>}
      {t === 'search' && <Search data={data} q={p.q || ''} />}
    </div>
    </PageShown.Provider>
  );
});
