// Pages you've been to stay alive, hidden, so switching back is instant (see App.jsx).
// So a page's things can be in the document twice, once hidden: this finds the one
// that's actually on screen.
export const visible = (sel, root = document) => [...root.querySelectorAll(sel)].find((el) => el.getClientRects().length > 0) || null;
