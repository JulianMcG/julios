// There's nothing at this address (or it's somewhere you can't go). On a page of
// its own it's laid out like the top of Explore, under the same header; over a
// game that isn't there, it's just the words.
import Hero from '../components/Hero.jsx';
import { Squircle } from '../components/ui.jsx';
import { navigate } from '../router.js';

export default function NotFound({ data, says, over = false }) {
  const back = <Squircle as="button" radius={22} type="button" className="signup-btn" onClick={() => navigate('/')}><span className="lbl">Back to Julio’s</span></Squircle>;
  if (over) {
    return (
      <div className="notfound player">
        <h1>404</h1>
        <p>{says || 'This page doesn’t exist.'}</p>
        {back}
      </div>
    );
  }
  return (
    <div className="page-inner has-hero nf-page">
      {data && <Hero data={data} />}
      <header className="hero-head">
        <h1 className="hero-title">Page not found</h1>
        <p className="muted nf-says">{says || 'The link might be broken, or the page has moved.'}</p>
        {back}
      </header>
    </div>
  );
}
