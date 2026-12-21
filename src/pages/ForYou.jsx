import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Row, Thumb } from '../components/GameCard.jsx';
import { Avatar, Name, Squircle } from '../components/ui.jsx';
import { STARTERS, forYou } from '../recommend.js';
import { actions, getState, useStore } from '../store.js';
import { useRoute } from '../router.js';
import Hero from '../components/Hero.jsx';
import MyEmulations from '../components/MyEmulations.jsx';
import { EMULATOR, useEmulations, useEmuPlayed } from '../emulations.js';
import { usePageShown } from '../pageShown.js';

// The page is worked out from a snapshot of what they've played, retaken a
// moment after a game closes: otherwise it would reshuffle behind the game, and
// the card the game shrinks back into would be gone.
function useSnapshot() {
  const [snap, setSnap] = useState(getState);
  const retake = useCallback(() => setSnap(getState()), []);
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
  return [snap, retake];
}

export default function ForYou({ data }) {
  const user = useStore((s) => s.user);
  const [snap, retake] = useSnapshot();
  const { fresh, picks, rows } = useMemo(() => forYou(data, snap), [data, snap]);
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
      <div className="welcome">
        <Avatar size={44} />
        <h1>{recent.length ? 'Welcome back' : 'Welcome'}{user?.username && <>, <Name name={user.username} /></>}</h1>
      </div>
      {recent.length < 3 && <Tastes chosen={snap.tastes} onPick={(k) => { actions.toggleTaste(k); retake(); }} />}
      <Row title="Jump back in" games={jump.slice(0, 20)} startOver={snap} />
      <Row title={fresh ? 'Good places to start' : 'Picked for you'} games={picks.map((r) => r.game)} />
      {favorites.length > 0 && <Row title="Favorites" games={favorites} />}
      <MyEmulations data={data} />
      {rows.map((r) => (r.type === 'because'
        ? <Row key={`b-${r.game.slug}`} title={`Because you played ${r.game.name}`} adornment={<span className="title-thumb"><Thumb game={r.game} size={28} /></span>} games={r.games} />
        : <Row key={r.title} title={r.title} games={r.games} />))}
    </div>
  );
}

// Someone new: tap what you like, and the picks below follow.
function Tastes({ chosen, onPick }) {
  return (
    <section className="row tastes">
      <header className="row-head"><h2>What do you like to play?</h2></header>
      <div className="taste-chips">
        {STARTERS.map(([k, name]) => (
          <Squircle as="button" radius={19} key={k} type="button" aria-pressed={chosen.includes(k)} className={`taste${chosen.includes(k) ? ' on' : ''}`} onClick={() => onPick(k)}>
            <span className="lbl">{name}</span>
          </Squircle>
        ))}
      </div>
    </section>
  );
}
