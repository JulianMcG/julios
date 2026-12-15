// Crazy Eights for two. Play a card that matches the top card's suit or rank; an
// eight goes on anything and you name the next suit. Can't play? Draw one, then
// play it if it fits or pass. First to empty their hand wins.
// state: { deck, pile, hands: { a, b }, suit, turn, drew }   (a card is 'QH', '8S', '10D')

export const SUITS = ['S', 'H', 'D', 'C'];
export const SUIT_SIGN = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_NAME = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const rank = (card) => card.slice(0, -1);
export const suit = (card) => card.slice(-1);

const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function start() {
  let deck = shuffle(SUITS.flatMap((s) => RANKS.map((r) => r + s)));
  const a = deck.slice(0, 7), b = deck.slice(7, 14);
  deck = deck.slice(14);
  // (the first card turned up isn't an eight)
  let k = deck.findIndex((c) => rank(c) !== '8');
  const top = deck[k];
  deck = deck.filter((_, i) => i !== k);
  return { deck, pile: [top], hands: { a, b }, suit: suit(top), turn: 'a', drew: false };
}

export const top = (state) => state.pile[state.pile.length - 1];
export const fits = (state, card) => rank(card) === '8' || suit(card) === state.suit || rank(card) === rank(top(state));
const other = (s) => (s === 'a' ? 'b' : 'a');

export function play(state, card, named) {
  const side = state.turn;
  const hands = { ...state.hands, [side]: state.hands[side].filter((c) => c !== card) };
  return { ...state, hands, pile: [...state.pile, card], suit: rank(card) === '8' ? named : suit(card), turn: other(side), drew: false, last: { by: side, card } };
}

export function draw(state) {
  let { deck, pile } = state;
  // (an empty deck is made again from the pile, all but its top card)
  if (!deck.length) { deck = shuffle(pile.slice(0, -1)); pile = pile.slice(-1); }
  if (!deck.length) return pass(state);
  const side = state.turn;
  return { ...state, deck: deck.slice(1), pile, hands: { ...state.hands, [side]: [...state.hands[side], deck[0]] }, drew: true, last: { by: side, drew: true } };
}

export const pass = (state) => ({ ...state, turn: other(state.turn), drew: false, last: { by: state.turn, passed: true } });

export function winner(state) {
  for (const s of ['a', 'b']) if (!state.hands[s].length) return s;
  return null;
}

// The computer plays a plain match before an eight, and names the suit it holds most of.
export function turn(state) {
  let s = state;
  const choose = () => {
    const hand = s.hands[s.turn];
    const ok = hand.filter((c) => fits(s, c));
    if (!ok.length) return null;
    const plain = ok.filter((c) => rank(c) !== '8');
    return (plain.length ? plain : ok)[Math.floor(Math.random() * (plain.length || ok.length))];
  };
  let card = choose();
  if (!card) { s = draw(s); if (s.turn !== state.turn) return s; card = choose(); if (!card) return pass(s); }
  const rest = s.hands[s.turn].filter((c) => c !== card);
  const most = SUITS.map((x) => [x, rest.filter((c) => suit(c) === x).length]).sort((p, q) => q[1] - p[1])[0][0];
  return play(s, card, most);
}
