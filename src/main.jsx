import './guard.js';       // (first: games can't notify you or open other sites)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App.jsx';
import { start } from './account.js';

start();
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// TEMP (test copy only): ?slowmo plays every animation 15 times slower, to look at the game-open motion
if (new URLSearchParams(window.location.search).has('slowmo')) {
  setInterval(() => document.getAnimations().forEach((a) => { if (a.playbackRate !== 1 / 15) a.playbackRate = 1 / 15; }), 5);
}
