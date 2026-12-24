// Julio, your coach: what he says, and how he judges a move. He reads the engine's view
// of the position before and after you move, and says it like a guy who lives in a can.
import { PIECE_NAMES } from './pieces.js';
import { winChance } from './engine.js';

const pick = (() => {
  const last = new Map();
  return (key, list) => {
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && last.get(key) === i) i = (i + 1) % list.length;
    last.set(key, i);
    return list[i];
  };
})();
const fill = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

const LINES = {
  hello: [
    'Hey. I’m Julio. I live in a can, but I know my chess.',
    'Pull up a chair. Or a can. Whatever you’ve got.',
    'Back for more? I polished the pieces for you.',
    'I’ve been practicing in here. It’s dark, but you get used to it.',
  ],
  helloXmas: [
    'Merry Christmas! I got you a chess game. And a hat. The hat is for me.',
    'Happy holidays from the can. Fancy a game?',
  ],
  signedOut: ['Sign in to Julio’s and I’ll keep your games, so you can play your friends too.'],
  noFriends: ['Add some friends on Julio’s and you can challenge them right here.'],
  startBot: ['{bot} is ready. Make the first move count.', 'You versus {bot}. I’ll be right here.', 'Let’s see what {bot} has got. Your move.'],
  startBotBlack: ['{bot} has white, so they go first. Watch what they do.', '{bot} starts. Stay calm, it’s just chess.'],
  startFriend: ['Me? I’m just watching. No hints in friend games. That’s the rule.', 'A game between friends. I’ll keep quiet till it’s over. Mostly.'],
  uncoached: ['Coaching’s off. I’ll be over here, not saying anything. Very hard for me.'],
  best: ['That’s the one. I’d have played it too.', 'Clean.', 'Yep. Exactly that.', 'Okay, show-off.', 'Perfect. Did you peek in my can?'],
  good: ['Solid.', 'That works.', 'Nothing wrong with that.', 'Good move. Keep going.', 'I like it.'],
  inaccuracy: ['Hmm. {best} was a little better.', 'Not bad, but {best} was tidier.', 'Fine, but I had my eye on {best}.'],
  mistake: ['Careful. {threat}', 'That one stings a bit. {best} was the move.', 'Hmm, not that one. {threat}'],
  blunder: ['Oof. {threat}', 'I had to look away for that one. {best} was it.', 'Ouch. {threat}'],
  missedMate: ['There was checkmate there! {best} would have done it.', 'You had mate! {best}. Next time.'],
  freebie: ['Psst. Look at what {bot} just left lying around.', 'Wait. Did {bot} just leave something hanging?', '{bot} slipped. Take a good look before you move.'],
  check: ['Check! Make them sweat.', 'Check. Now they have to deal with it.'],
  castle: ['Castled. Your king says thanks.', 'King tucked in. Smart.'],
  opening: ['The {name}. Classic.', 'Ah, the {name}. I see you’ve done some reading.', 'This is the {name}. Nice.'],
  hint1: ['Look at your {piece} on {from}.', 'Your {piece} on {from} wants to do something.', 'I’d think about that {piece} on {from}.'],
  hint2: ['{Piece} to {to}. You didn’t hear it from me.', 'Put the {piece} on {to}. Trust me.'],
  hintMate: ['There’s checkmate here. Look for it.'],
  undo: ['Fine, take it back. I didn’t see anything.', 'Rewind. Nobody saw. Probably.'],
  resume: ['Welcome back. Your move.', 'Right where we left it. Your move.', 'Back at it. Take your time.'],
  thinking: ['{bot} is thinking…', '{bot} is thinking…'],
  win: ['You beat {bot}! I’d put this on the fridge, but I live in a can.', 'Ha! {bot} didn’t see that coming.', 'That’s a win. I knew you had it in you.'],
  winJulio: ['You beat me. At full strength. I’m going back in the can for a while.', 'Okay. You beat me. Don’t tell anyone.'],
  lose: ['{bot} got you this time. Want to run it back?', 'Tough one. Every loss is a lesson, or so I tell myself.', 'Not this time. Try again?'],
  loseJulio: ['Good game. I’ve had a lot of time to practice in here.', 'Don’t feel bad. Nobody beats me in my own can.'],
  draw: ['A draw. Everybody goes home happy. Or nobody does.', 'Draw. Honestly, respectable.'],
  friendWin: ['You won! Good game.', 'That’s a win. Shake hands. Or wave.'],
  friendLose: ['{them} won this one. Rematch?', 'Good game. {them} had it today.'],
  friendDraw: ['A draw. Even-steven.'],
  review: ['Want me to go through it with you?'],
  reviewing: ['Let me look through this…', 'Going through every move…'],
  waitingFriend: ['Waiting for {them} to say yes.', 'The board’s set up. Just waiting on {them}.'],
  askedYou: ['{them} wants a game. You in?'],
  theirMove: ['Waiting for {them}…', 'Their move. Go grab a snack.'],
  drawOffered: ['{them} offers a draw.'],
};
export const say = (key, vars = {}) => fill(pick(key, LINES[key] || [key]), vars);

// a few openings, by how they start (the longest that fits wins)
const OPENINGS = [
  ['e4 e5 Nf3 Nc6 Bb5', 'Spanish Game'], ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Giuoco Piano'], ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Two Knights Defense'],
  ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'], ['e4 e5 Nf3 Nc6 d4', 'Scotch Game'], ['e4 e5 Nf3 Nf6', 'Petrov Defense'],
  ['e4 e5 f4', 'King’s Gambit'], ['e4 e5 Nc3', 'Vienna Game'], ['e4 c5', 'Sicilian Defense'], ['e4 e6', 'French Defense'],
  ['e4 c6', 'Caro-Kann Defense'], ['e4 d5', 'Scandinavian Defense'], ['e4 d6', 'Pirc Defense'], ['e4 g6', 'Modern Defense'],
  ['e4 Nf6', 'Alekhine’s Defense'], ['d4 d5 c4 dxc4', 'Queen’s Gambit Accepted'], ['d4 d5 c4 e6', 'Queen’s Gambit Declined'],
  ['d4 d5 c4 c6', 'Slav Defense'], ['d4 d5 c4', 'Queen’s Gambit'], ['d4 d5 Bf4', 'London System'], ['d4 Nf6 Bf4', 'London System'],
  ['d4 Nf6 c4 e6 Nc3 Bb4', 'Nimzo-Indian Defense'], ['d4 Nf6 c4 g6 Nc3 Bg7', 'King’s Indian Defense'], ['d4 Nf6 c4 g6 Nc3 d5', 'Grünfeld Defense'],
  ['d4 f5', 'Dutch Defense'], ['c4', 'English Opening'], ['Nf3 d5', 'Réti Opening'],
];
export function openingOf(sans) {
  const line = sans.join(' ');
  let best = null;
  for (const [moves, name] of OPENINGS) if ((line === moves || line.startsWith(`${moves} `)) && (!best || moves.length > best[0].length)) best = [moves, name];
  return best ? best[1] : null;
}

// how the mover's chances changed: the engine's best line before the move (mover to play)
// and after it (other side to play). Gives { kind, loss, missedMate }
export function judge(before, after, played) {
  if (!before || !after) return null;
  const score = (l) => (l.mate != null ? (l.mate > 0 ? 10000 - l.mate * 10 : -10000 - l.mate * 10) : l.cp);
  const was = winChance(score(before)), now = winChance(-score(after));
  const loss = Math.max(0, was - now);
  const missedMate = before.mate != null && before.mate > 0 && !(after.mate != null && after.mate < 0);
  let kind = 'good';
  if (played === before.move || loss < 2) kind = 'best';
  else if (loss < 7) kind = 'good';
  else if (loss < 14) kind = 'inaccuracy';
  else if (loss < 24) kind = 'mistake';
  else kind = 'blunder';
  if (missedMate && kind !== 'best' && (kind === 'good' || kind === 'inaccuracy')) kind = 'mistake';
  return { kind, loss, missedMate, was, now };
}

// what the other side can do now, in a few words ('' if nothing stands out)
export function threatOf(chess, after) {
  if (!after) return '';
  if (after.mate != null && after.mate > 0) return after.mate === 1 ? 'They have checkmate in one now.' : `They have checkmate in ${after.mate} now.`;
  const m = after.move && chess.moves({ verbose: true }).find((x) => x.from + x.to + (x.promotion || '') === after.move);
  if (m?.captured && m.captured !== 'p') return `They can take your ${PIECE_NAMES[m.captured]} on ${m.to} now.`;
  if (m?.captured) return `They can win a pawn on ${m.to} now.`;
  return '';
}
