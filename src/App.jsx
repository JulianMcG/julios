import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import Nav from './components/Nav.jsx';
import { PlayerContext } from './components/GameCard.jsx';
import Explore from './pages/Explore.jsx';
import ForYou from './pages/ForYou.jsx';
import Search from './pages/Search.jsx';
import Dev from './pages/Dev.jsx';
import NotFound from './pages/NotFound.jsx';
import Legal from './pages/Legal.jsx';
import HeaderLab from './pages/HeaderLab.jsx';
import ToastLab from './pages/ToastLab.jsx';
import Player from './player/Player.jsx';
import Toasts from './components/Toast.jsx';
import Welcome from './components/Welcome.jsx';
import { inCategory, useGames } from './data.js';
import { navigate, useRoute } from './router.js';
import { useStore } from './store.js';
import { setPlaying, unseen, useFriends } from './friends.js';
import { DEVS } from './names.js';
import { emulation, isEmulation, markAdded, refreshEmulations } from './emulations.js';
import Arrival from './components/Arrival.jsx';
import { useSettings } from './theme.js';
import { useDevice } from './device.js';
import TabBar from './components/TabBar.jsx';
import './panel.css';


export default function App() {
  const data = useGames();
  const route = useRoute();
  const { user, navPosition, calm } = useStore((s) => s);
  useSettings();
  // phones: the menu is always along the top, with the tabs in a bar at the bottom
  const { phone } = useDevice();
  const navAt = phone ? 'top' : navPosition;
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
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [pageKey]);

  // Opening by URL (deep link / forward button) and closing by back button.
  useEffect(() => {
    if (route.page === 'play' && (!player || player.slug !== route.slug)) {
      // a game picked from inside the player swaps in place
      setPlayer({ slug: route.slug, rect: null, swap: !!player && !player.closing });
    } else if (route.page !== 'play' && player && !player.closing) {
      setPlayer(find(player.slug) ? { ...player, closing: true } : null);      // (a missing game has no closing to do)
    }
  }, [route.page, route.slug]); // eslint-disable-line react-hooks/exhaustive-deps


  const openGame = useCallback((slug, rect) => {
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
  useEffect(() => { document.title = `${unread ? `(${unread}) ` : ''}${gameName ? `${gameName} - ` : ''}Julio's`; }, [unread, gameName]);

  if (!data) return <div className="boot" />;
  if (route.page === 'header') return <HeaderLab data={data} />;
  if (route.page === 'toasts') return <><ToastLab data={data} /><Toasts /></>;

  return (
    <MotionConfig reducedMotion={calm ? 'always' : 'user'}>
      <PlayerContext.Provider value={ctx}>
        <div className={tab === 'dev' ? 'app' : `app nav-pos-${navAt}`}>
          {/* the developer panel is a workspace of its own */}
          {tab !== 'dev' && <Nav active={tab} position={navAt} />}
          <main className="pages">
            <div key={pageKey} className="page">
              {tab === 'foryou' && <ForYou data={data} />}
              {tab === 'explore' && <Explore data={data} category={page.category} />}
              {tab === 'missing' && <NotFound data={data} />}
              {tab === 'legal' && <Legal doc={page.doc} />}
              {tab === 'dev' && <Dev who={user.username.toLowerCase()} />}
              {tab === 'search' && <Search data={data} q={page.q || ''} />}
            </div>
          </main>
        </div>
        {player && game && (
          <Player
            key={player.slug}
            game={game}
            fromRect={player.rect}
            swap={!!player.swap}
            onSwitch={(slug) => navigate(`/play/${encodeURIComponent(slug)}`, { replace: true, state: window.history.state })}
            closing={!!player.closing}
            onClosed={() => setPlayer(null)}
            onNavigate={(path) => navigate(path)}
            onClose={closePlayer}
          />
        )}
        {phone && tab !== 'dev' && <TabBar active={tab} hidden={!!player} />}
        {arrival && <Arrival key={arrival.slug} arrival={arrival} onDone={() => setArrival(null)} />}
        <Toasts />
        {tab !== 'dev' && <Welcome playing={route.page === 'play'} />}
        {player && !game && <NotFound over says="That game isn’t available." />}
      </PlayerContext.Provider>
    </MotionConfig>
  );
}
