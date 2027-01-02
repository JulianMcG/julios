import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Row, Thumb } from '../components/GameCard.jsx';
import { Avatar, Name } from '../components/ui.jsx';
import { forYou, starterRows } from '../recommend.js';
import { actions, getState, useStore } from '../store.js';
import { useTrending } from '../trending.js';
import { useExploreStats } from '../explore.js';
import { PREVIEW } from '../demo.js';
import { useRoute } from '../router.js';
import Hero from '../components/Hero.jsx';
import MyEmulations from '../components/MyEmulations.jsx';
import { EMULATOR, useEmulations, useEmuPlayed } from '../emulations.js';
import { usePageShown } from '../pageShown.js';

// The page is worked out from a snapshot of what they've played, retaken a
// moment after a game closes: otherwise it would reshuffle behind the game, and
// the card the game shrinks back into would be gone.
// (preview copies only: ?fresh shows the page as someone who hasn't played anything sees it)
const AS_NEW = PREVIEW && /[?&]fresh\b/.test(window.location.search);
const take = () => {
  const s = getState();
  return AS_NEW ? { ...s, history: [], favorites: [], playtime: {}, lastPlayed: {}, tastes: [], shown: {} } : s;
};

function useSnapshot() {
  const [snap, setSnap] = useState(take);
  const retake = useCallback(() => setSnap(take()), []);
  const playing = useRoute().page === 'play';
  const was = useRef(playing);
  useEffect(() => {
    const left = was.current && !playing;
    was.current = playing;
    if (!left) return undefined;
    const t = setTimeout(retake, 800);
    return () => clearTimeout(t);
  }, [playing, retake]);
  // the page stays built while you're on another tab: coming back takes a fresh
  // look, as opening it anew did
  const shown = usePageShown();
  const hid = useRef(!shown);
  useEffect(() => {
    if (!shown) { hid.current = true; return; }
    if (hid.current) { hid.current = false; retake(); }
  }, [shown, retake]);
  return [snap, retake, playing];
}

export default function ForYou({ data }) {
  const user = useStore((s) => s.user);
  const [snap, , playing] = useSnapshot();
  const { fresh, picks, rows } = useMemo(() => forYou(data, snap), [data, snap]);
  // someone new gets what everyone's playing, until their first game
  const trending = useTrending(data, playing || !fresh);
  const [stats, statsReady] = useExploreStats();
  const starters = useMemo(() => (fresh && statsReady ? starterRows(data, stats, picks.map((r) => r.game.slug)) : []),
    [fresh, statsReady, data, stats, picks]);
  // (Trending moves every minute: it leaves out what's already in the row above, and the
  // rows under it leave out what Trending shows)
  const above = new Set(picks.map((r) => r.game.slug));
  // (topped up to 10 with the most played games of the week, so it never sits half empty)
  const live = useMemo(() => {
    const out = trending.filter((g) => !above.has(g.slug));
    const all = stats?.games || {};
    const more = Object.keys(all).sort((a, b) => (all[b][0] - all[a][0]) || (all[b][3] - all[a][3]))
      .map((s) => data.bySlug[s]).filter((g) => g?.icon && g.slug !== EMULATOR && !g.slug.startsWith('emu-'));
    for (const g of more) {
      if (out.length >= 10) break;
      if (!above.has(g.slug) && !out.includes(g)) out.push(g);
    }
    return out;
  }, [trending, stats, data, picks]); // eslint-disable-line react-hooks/exhaustive-deps
  const nowShown = new Set(live.length >= 4 ? live.map((g) => g.slug) : []);
  const get = (slugs) => slugs.map((s) => data.bySlug[s]).filter(Boolean);
  const recent = get(snap.history);
  const favorites = get(snap.favorites);
  // once My Emulations is showing, Julio's Emulator lives there and not here; the games you've
  // played in it do show, each where it falls by when you last played it
  const mine = useEmulations(), emuPlayed = useEmuPlayed();
  const emulating = mine.length > 0;
  const jump = [
    ...(emulating ? recent.filter((g) => g.slug !== EMULATOR) : recent).map((g, i) => ({ g, t: snap.lastPlayed?.[g.slug] || -i })),
    ...mine.filter((g) => emuPlayed[g.slug]).map((g) => ({ g, t: emuPlayed[g.slug] })),
  ].sort((a, b) => b.t - a.t).map((x) => x.g);

  const shown = picks.map((r) => r.game.slug).join(' ');
  useEffect(() => { if (!fresh && shown) actions.suggested(shown.split(' ')); }, [fresh, shown]);

  return (
    <div className="page-inner has-hero">
      <Hero data={data} />
      <div className={`welcome${fresh ? ' with-note' : ''}`}>
        <Avatar size={44} />
        <h1>{recent.length ? 'Welcome back' : 'Welcome'}{user?.username && <>, <Name name={user.username} /></>}</h1>
      </div>
      {fresh && <p className="welcome-note">Play anything, and this page learns what you like.</p>}
      <Row title="Jump back in" games={jump.slice(0, 20)} startOver={snap} />
      <Row title={fresh ? 'Good places to start' : 'Picked for you'} games={picks.map((r) => r.game)} />
      {fresh && live.length >= 4 && <Row title="Trending now" games={live} />}
      {starters.map((r) => <Row key={r.kind} title={r.title} games={r.games.filter((g) => !nowShown.has(g.slug))} />)}
      {favorites.length > 0 && <Row title="Favorites" games={favorites} />}
      <MyEmulations data={data} />
      {rows.map((r) => (r.type === 'because'
        ? <Row key={`b-${r.game.slug}`} title={`Because you played ${r.game.name}`} adornment={<span className="title-thumb"><Thumb game={r.game} size={28} /></span>} games={r.games} />
        : <Row key={r.title} title={r.title} games={r.games} />))}
    </div>
  );
}
