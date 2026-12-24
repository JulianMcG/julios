// The search over a game hands its pill's place on screen to the search page when
// Enter opens it, so the page's own bar can fly in from there into its place.
let from = null;
export const handOff = (el) => {
  const r = el?.getBoundingClientRect();
  from = r ? { left: r.left, top: r.top, width: r.width, height: r.height, t: performance.now() } : null;
};
export const take = () => {
  const f = from;
  from = null;
  return f && performance.now() - f.t < 1500 ? f : null;
};
