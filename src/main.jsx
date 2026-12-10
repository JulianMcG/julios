import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/500.css';
import './styles.css';
import App from './App.jsx';
import Account from './components/Account.jsx';
import { cloud } from './account.js';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {cloud ? <Account><App /></Account> : <App />}
  </StrictMode>,
);
