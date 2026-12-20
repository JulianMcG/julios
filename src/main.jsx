import './guard.js';       // (first: games can't notify you or open other sites)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './mobile.css';
import './device.js';    // (marks the page as touch / phone before anything draws)
import App from './App.jsx';
import { start } from './account.js';

start();
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
