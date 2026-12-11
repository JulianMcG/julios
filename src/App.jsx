import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import Nav from './components/Nav.jsx';
import { PlayerContext } from './components/GameCard.jsx';
import Explore from './pages/Explore.jsx';
import ForYou from './pages/ForYou.jsx';
import Search from './pages/Search.jsx';
import HeaderLab from './pages/HeaderLab.jsx';
import Player from './player/Player.jsx';
import Toasts from './components/Toast.jsx';
import { useGames } from './data.js';
import { navigate, useRoute } from './router.js';
import { useStore } from './store.js';
import { setPlaying } from './friends.js';
import { useSettings } from './theme.js';
import './panel.css';


export default function App() {
  const data = useGames();
  const route = useRoute();
  const { user, navPosition, calm } = useStore((s) => s);
  useSettings();
  const [player, setPlayer] = useState(null); // { slug, rect, closing }

  // The page shown behind the player is the last non-player route.
  const base = useRef(route.page === 'play' ? { page: 'home' } : route);
  if (route.page !== 'play') base.current = route;
  const page = base.current;

  const tab = page.page === 'search' ? 'search' : page.page === 'explore' || !user ? 'explore' : 'foryou';

  const pageKey = tab + (page.category ? `/${page.category}` : '');
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [pageKey]);

  // Opening by URL (deep link / forward button) and closing by back button.
  useEffect(() => {
    if (route.page === 'play' && (!player || player.slug !== route.slug)) {
      // a game picked from inside the player swaps in place
      setPlayer({ slug: route.slug, rect: null, swap: !!player && !player.closing });
    } else if (route.page !== 'play' && player && !player.closing) {
      setPlayer({ ...player, closing: true });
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
      navigate(b.page === 'explore' ? `/explore${b.category ? `/${b.category}` : ''}` : b.page === 'search' ? '/search' : '/');
    }
  }, []);

  useEffect(() => {
    if (!player) return;
    const onKey = (e) => { if (e.key === 'Escape' && !document.fullscreenElement) closePlayer(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [player, closePlayer]);

  const ctx = useMemo(() => ({ openGame }), [openGame]);
  const game = player && data?.bySlug[player.slug];

  // what friends see you playing
  const on = game && !player.closing ? game.slug : null;
  useEffect(() => { setPlaying(on); }, [on]);

  if (!data) return <div className="boot" />;
  if (route.page === 'header') return <HeaderLab data={data} />;

  return (
    <MotionConfig reducedMotion={calm ? 'always' : 'user'}>
      <PlayerContext.Provider value={ctx}>
        <div className={`app nav-pos-${navPosition}`}>
          <Nav active={tab} position={navPosition} />
          <main className="pages">
            <div key={pageKey} className="page">
              {tab === 'foryou' && <ForYou data={data} />}
              {tab === 'explore' && <Explore data={data} category={page.category} />}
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
          />
        )}
        <Toasts />
        {player && !game && <NotFound onBack={() => navigate('/explore')} />}
      </PlayerContext.Provider>
    </MotionConfig>
  );
}

function NotFound({ onBack }) {
  return (
    <div className="player notfound">
      <p>That game isn’t available.</p>
      <button type="button" className="see-all" onClick={onBack}><span className="lbl">Back to Explore</span></button>
    </div>
  );
}
