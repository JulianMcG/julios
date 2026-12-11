import './guard.js';       // (first: games can't notify you or open other sites)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/500.css';
import './styles.css';
import App from './App.jsx';
import { start } from './account.js';

start();
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
