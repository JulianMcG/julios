// /toasts: every toast the app can show, for working on how they look. Temporary.
// Each row fires the real one; the column beside it is the same toast held still.
import { useState } from 'react';
import { FavouriteIcon, Flag02Icon, Link01Icon } from '@hugeicons/core-free-icons';
import { toast, ToastCard } from '../components/Toast.jsx';
import { openFriend } from '../friends.js';
import Switch from '../components/Switch.jsx';

export default function ToastLab({ data }) {
  const [light, setLight] = useState(document.documentElement.dataset.theme === 'light');
  const games = data.games.filter((g) => g.icon);
  const [a, b, c] = [games[0], games[7] || games[1], games[19] || games[2]];
  const julio = { name: 'julio', avatar: { game: b.slug } };
  const sam = { name: 'sam_plays', avatar: null };

  const all = [
    { group: 'Game menu', items: [
      ['Link copied', Link01Icon, 'Link copied', { game: a, look: 'good' }],
      ['Couldn’t copy', Link01Icon, 'Couldn’t copy the link', { game: a, look: 'bad' }],
      ['Added to favorites', FavouriteIcon, 'Added to favorites', { game: a, look: 'heart' }],
      ['Removed from favorites', FavouriteIcon, 'Removed from favorites', { game: a }],
      ['Game reported', Flag02Icon, 'Game reported, thanks', { game: a }],
    ] },
    { group: 'Friends', items: [
      ['Invite', null, julio.name, { face: julio, game: c, note: `Invited you to ${c.name}`, long: true, onClick: openFriend(julio.name, false) }],
      ['Friend request', null, sam.name, { face: sam, note: 'Wants to be friends', long: true, onClick: openFriend(sam.name, false) }],
      ['Playing with you', null, julio.name, { face: julio, game: b, note: `Is playing ${b.name} with you`, long: true, onClick: openFriend(julio.name, true) }],
      ['New friend', null, sam.name, { face: sam, note: 'Is now your friend', long: true, onClick: openFriend(sam.name, true) }],
      ['Online', null, julio.name, { face: julio, note: 'Is online', long: true, look: 'online', onClick: openFriend(julio.name, true) }],
    ] },
    { group: 'No picture', items: [
      ['Icon only', Link01Icon, 'Link copied', { look: 'good' }],
      ['Words only', null, 'Saved', {}],
    ] },
  ];
  const flat = all.flatMap((g) => g.items);
  const playAll = () => flat.forEach(([, icon, text, more], i) => setTimeout(() => toast(icon, text, more), i * 1400));
  const flip = () => { const l = !light; document.documentElement.dataset.theme = l ? 'light' : 'dark'; setLight(l); };

  const [sw, setSw] = useState(true);
  return (
    <div className="tl">
      <header className="tl-head">
        <div>
          <h1>Toasts</h1>
          <p className="muted">Every toast in the app. Click a row to fire it; hover a live toast to hold it, click to dismiss.</p>
        </div>
        <div className="tl-actions">
          <button className="tl-btn" onClick={flip}>{light ? 'Dark' : 'Light'} mode</button>
          <button className="tl-btn main" onClick={playAll}>Play all</button>
        </div>
      </header>
      {/* (for checking the switch outside the settings panel: small as in the game menu, and big) */}
      <div className="tl-switches" style={{ display: 'flex', gap: 24, alignItems: 'center', margin: '24px 0' }} aria-label="Switches">
        <button type="button" role="switch" aria-checked={sw} onClick={() => setSw(!sw)} style={{ display: 'flex' }}><Switch small on={sw} onChange={setSw} /></button>
        <button type="button" role="switch" aria-checked={sw} onClick={() => setSw(!sw)} style={{ display: 'flex' }}><Switch on={sw} onChange={setSw} /></button>
      </div>
      {all.map(({ group, items }) => (
        <section key={group} className="tl-group">
          <h2>{group}</h2>
          {items.map(([label, icon, text, more]) => (
            <button key={label} className="tl-row" onClick={() => toast(icon, text, more)}>
              <span className="tl-label">{label}<small>{more.long ? '4s' : '2.6s'}{more.look ? ` · ${more.look}` : ''}{more.onClick ? ' · opens a friend’s page or notifications' : ''}</small></span>
              <span className="tl-still toasts"><span className="toast-slot"><ToastCard t={{ icon, text, look: '', ...more }} /></span></span>
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}
