import { createContext, useContext } from 'react';

// Whether the page this is part of is the one on screen. Pages you've been to stay
// built but hidden (see App.jsx), so anything a page does to the whole window (the
// address bar, focus) waits until it's shown.
export const PageShown = createContext(true);
export const usePageShown = () => useContext(PageShown);
