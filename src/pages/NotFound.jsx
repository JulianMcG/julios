// There's nothing at this address (or it's somewhere you can't go).
import { Squircle } from '../components/ui.jsx';
import { navigate } from '../router.js';

export default function NotFound({ says = 'This page doesn’t exist.', over = false }) {
  return (
    <div className={`notfound${over ? ' player' : ''}`}>
      <h1>404</h1>
      <p>{says}</p>
      <Squircle as="button" radius={22} type="button" className="signup-btn" onClick={() => navigate('/')}><span className="lbl">Back to Julio’s</span></Squircle>
    </div>
  );
}
