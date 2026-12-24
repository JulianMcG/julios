// Everything Julio says. Each line is spoken in his own voice: the clips in ./voice were
// made from these words (scripts/julio-voice in the repo makes them again after a change).
// A line may hold one {piece} or {opening}; those are made once for each value.
// Keep the words and the clips in step: change a line, make its clip again.

export const PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
export const OPENINGS = [
  'Spanish Game', 'Giuoco Piano', 'Two Knights Defense', 'Italian Game', 'Scotch Game', 'Petrov Defense',
  'King’s Gambit', 'Vienna Game', 'Sicilian Defense', 'French Defense', 'Caro-Kann Defense', 'Scandinavian Defense',
  'Pirc Defense', 'Modern Defense', 'Alekhine’s Defense', 'Queen’s Gambit Accepted', 'Queen’s Gambit Declined',
  'Slav Defense', 'Queen’s Gambit', 'London System', 'Nimzo-Indian Defense', 'King’s Indian Defense', 'Grünfeld Defense',
  'Dutch Defense', 'English Opening', 'Réti Opening',
];

export const LINES = {
  // the front room
  hello: [
    'Hey, you made it. Pick someone and let’s play.',
    'Oh, hi. I was just setting the pieces back up.',
    'Good timing. I was getting bored in here.',
    'Welcome back. Who are we playing today?',
    'Hey! Grab a seat. Well, I’ve got the can, you get the chair.',
    'There you are. The board’s ready when you are.',
    'Hi. I’ve been practicing openings against the lid. The lid is not very good.',
    'Okay, chess time. Pick an opponent.',
    'Oh good, company. Let’s play something.',
    'Hey. Fair warning, I have opinions about your moves.',
    'Back for more? I like that.',
    'Hi! Pick someone you can beat, or someone you can’t. Both are fun.',
  ],
  helloLate: [
    'Chess this late? Same, honestly.',
    'Up late, huh. One game, then bed. Maybe two.',
    'Late night game. My favorite kind.',
    'It’s pretty late. Let’s make it a good one.',
  ],
  coachOn: [
    'Okay, I’ll coach. I’ll tell you when something’s off, and why.',
    'Coaching’s on. Hints and take-backs are there if you want them.',
  ],
  coachOff: [
    'No coaching. I’ll keep my thoughts to myself. Mostly.',
    'You’re on your own this time. I’ll be quiet.',
  ],
  signedOut: ['If you sign in, I’ll keep your games, and you can play your friends.'],
  noFriends: ['Add some friends on Julio’s and you can challenge them here.'],
  voiceOn: [
    'Okay, I can talk again.',
    'Hello? Yeah, that’s working.',
    'And I’m back.',
  ],

  // what Julio thinks of each opponent, when you pick one
  meetPebble: [
    'Pebble is brand new to chess. Good for practicing without pressure.',
    'Pebble still forgets how the knight moves sometimes. Go easy.',
  ],
  meetBiscuit: [
    'Biscuit likes to trade pieces and doesn’t think too far ahead.',
    'Biscuit leaves stuff hanging a lot. Keep your eyes open and take it.',
  ],
  meetMarlowe: [
    'Marlowe knows the basics and a couple of openings. A fair fight.',
    'Marlowe is solid until things get messy. So make things messy.',
  ],
  meetVesper: [
    'Vesper doesn’t make many free mistakes. You’ll have to earn it.',
    'Vesper is patient. Don’t rush, and check what’s attacked before every move.',
  ],
  meetAtlas: [
    'Atlas is a strong club player. Expect to get punished for loose pieces.',
    'Atlas is tough. Play solid, and take your time.',
  ],
  meetJulio: [
    'Me? I don’t hold back. Just so you know.',
    'Okay, you asked for it. I’ll play my best.',
  ],

  // the game starts
  start: [
    'You’re white, so you go first. Take the center if you can.',
    'Your move. A good start is a pawn in the middle, then knights and bishops out.',
    'Go ahead. Get your pieces out early and castle soon.',
  ],
  startBlack: [
    'You’re black, so they go first. Watch what they’re planning.',
    'They’ve got white. Let’s see how they start.',
  ],
  startJulio: [
    'Alright, me versus you. Good luck.',
    'Let’s go. And no, I won’t go easy.',
  ],
  startFriend: [
    'Your move. Your friend’s waiting.',
    'You go first. Make it a good one.',
  ],
  resume: [
    'Right where we left off.',
    'Okay, back to it. Take a second to look at the board again.',
    'Picking this one back up. Here’s where we were.',
  ],

  // how your move was
  best: [
    'That’s the one.',
    'Exactly what I would’ve played.',
    'Yep. Top move.',
    'Nice. Couldn’t do better.',
    'Good. That’s the engine’s pick too.',
    'Okay, that’s really good. I’m a little jealous.',
    'Look at you.',
  ],
  good: [
    'Solid.',
    'That works.',
    'Fine move.',
    'Good, nothing wrong with that.',
    'Sure, why not.',
  ],
  inaccuracy: [
    'That’s okay, but there was something better.',
    'Not bad. There was a stronger move though.',
    'Close. Take a look at the green arrow.',
  ],
  mistake: [
    'Hmm, that one gives them a chance.',
    'That’s a mistake. Here’s what I’d have done.',
    'Oof. That makes things harder for you.',
    'Hmm. I’d want that one back.',
  ],
  blunder: [
    'Oh no. That one really hurts.',
    'Wait, wait. That’s a big one.',
    'Yikes. Look at what that allows.',
    'I’m going to pretend I didn’t see that. Actually no, look.',
  ],
  missedMate: [
    'You had checkmate there!',
    'Oh, there was a mate. You missed it.',
    'So close. That was checkmate on the board.',
  ],
  allowsMate: [
    'Careful, that lets them checkmate you.',
    'Uh oh. Now they have a mate.',
    'That opens your king up to checkmate.',
  ],
  hung: [
    'That leaves your {piece} hanging.',
    'Your {piece} isn’t protected anymore. They can just take it.',
    'Hold on, your {piece} can be taken for free now.',
    'Your {piece} is out there all by itself. Nobody’s watching it.',
  ],
  hungMoved: [
    'Your {piece} can just be taken there.',
    'That square isn’t safe for your {piece}.',
    'They can take your {piece} on that square.',
  ],
  missedWin: [
    'You could’ve won their {piece} there.',
    'There was a free {piece} for you. Look again.',
    'Their {piece} was up for grabs.',
  ],

  // what your move did
  wins: [
    'Nice, you win their {piece}.',
    'And that’s their {piece}. Thank you very much.',
    'Free {piece}. Love that.',
    'Their {piece}! They’re going to miss that.',
  ],
  fork: [
    'A fork! Two pieces attacked at once.',
    'Fork. They can’t save both.',
    'Ooh, that’s a fork. Something’s going to fall.',
    'Fork! I love a good fork. Not the eating kind. Okay, also the eating kind.',
  ],
  castle: [
    'Castled. Your king’s a lot safer now.',
    'Good, king tucked away.',
    'Castling. Always a good idea.',
    'Castled. The king’s in his little house now.',
  ],
  checkWins: [
    'Check, and it wins material. Nice.',
    'That check is strong. Watch what happens next.',
  ],
  threatens: [
    'Now their {piece} is under attack.',
    'Nice, you’re going after their {piece}.',
    'That puts pressure on their {piece}.',
  ],
  develop: [
    'Good, getting your {piece} out.',
    'Developing. That’s the plan.',
    'Nice, another piece in the game.',
  ],
  center: [
    'Pawn in the center. Good start.',
    'Taking the middle. Classic.',
  ],
  earlyQueen: [
    'Careful bringing the queen out this early. She can get chased around.',
    'Queen out already? It works sometimes, but she’s easy to attack.',
  ],
  check: [
    'Check!',
    'Check. Let’s see how they get out of that.',
    'And that’s check.',
  ],
  enPassant: [
    'En passant! Not many people know that one.',
    'Oh, en passant. Very nice.',
  ],
  promote: [
    'New queen!',
    'Promoted. That pawn made it all the way.',
  ],
  underpromote: [
    'A {piece} instead of a queen? Okay, if you know what you’re doing.',
    'You picked a {piece}. Bold choice.',
  ],
  opening: [
    'This is the {opening}.',
    'Oh, the {opening}. Nice.',
    'We’re in the {opening} now.',
  ],

  // what they just did
  freebie: [
    'Wait. They just left their {piece} open. Look.',
    'Hey, their {piece} isn’t safe. Can you take it?',
    'Look at their {piece}. Something’s wrong there.',
    'Uh, they might have just made a mistake. Look at their {piece}.',
  ],
  mateThreat: [
    'Careful, they’re threatening checkmate.',
    'Watch your king. They’ve got a mate coming.',
    'Look out. If you don’t do something, it’s mate.',
  ],
  underAttack: [
    'Heads up, your {piece} is under attack.',
    'They’re going after your {piece}.',
    'Your {piece} needs help.',
  ],
  inCheck: [
    'You’re in check.',
    'Check. Get your king out of there.',
  ],
  theyCapture: [
    'They took one.',
    'That’s a trade.',
    'They grabbed it.',
    'Rude, but fair.',
  ],
  loseQueen: [
    'Oh no, your queen.',
    'Your queen’s gone. Okay. We keep going.',
    'Your queen! Okay. Deep breath.',
  ],

  // hints, in two steps
  hint1: [
    'Look at your {piece}.',
    'Your {piece} has a good move.',
    'Try something with your {piece}.',
  ],
  hint2: [
    'Right there.',
    'That square.',
    'Follow the arrow.',
  ],
  hintMate: [
    'There’s a checkmate here. Find it.',
    'You have mate. Look at their king.',
  ],
  hintNone: [
    'Nothing special here. Just make a solid move.',
    'Almost anything works. Go with your gut.',
  ],
  undo: [
    'Sure, try that again.',
    'Okay, take two.',
    'Take-back. No judgment.',
    'Take-back. I didn’t see anything.',
  ],
  idle: [
    'Take your time.',
    'Still thinking? That’s fine.',
    'Check what’s attacked before you move.',
    'Before you move, ask what their last move was trying to do.',
    'No rush.',
    'I’d move for you, but I don’t have arms.',
  ],
  thinking: [
    'They’re thinking.',
    'Hmm, what are they up to.',
  ],
  poke: [
    'Hey!',
    'I’m watching the game, I promise.',
    'Yes?',
    'That tickles.',
    'Careful, the can tips over.',
    'I’m here, I’m here.',
  ],

  // the end
  win: [
    'You won! Nice game.',
    'That’s a win. Well played.',
    'Got them! Good game.',
    'You won! I’m telling everyone. Well, the trash bags. They’re very impressed.',
  ],
  winJulio: [
    'You beat me. Okay. Well played.',
    'Huh. You actually beat me. Good game.',
  ],
  lose: [
    'They got you this time. Want to see where it turned?',
    'Tough one. Let’s look at what happened.',
    'That’s a loss, but you’ll learn more from it than a win.',
    'They got you. Happens to everyone. Happens to me, and I live in here.',
  ],
  loseJulio: [
    'Good game. Want a rematch?',
    'I got you this time. Try again?',
  ],
  draw: [
    'A draw. Nobody wins, nobody loses.',
    'It’s a draw. Fair enough.',
    'A draw. Everybody gets a participation trophy.',
  ],
  stalemate: [
    'Stalemate. No legal moves, but no check, so it’s a draw.',
    'Ah, stalemate. Always leave their king a square to move to.',
  ],
  resigned: [
    'You gave up. That’s fine. Next one.',
    'Okay, let’s start fresh.',
  ],

  // the review
  review: [
    'Let me go through the game.',
    'Okay, looking over every move.',
  ],
  reviewGood: [
    'That was a really clean game.',
    'Barely any mistakes. Nice.',
  ],
  reviewSome: [
    'Pretty good game. There were a couple of moments worth a look.',
    'Mostly solid. Let’s look at the few spots that went wrong.',
  ],
  reviewMany: [
    'There’s a lot we can learn from this one. Let’s start with the first one.',
    'Okay, a few things to go over. Here’s the first.',
  ],

  // friend games
  waitingFriend: [
    'The board’s set up. Waiting for them to say yes.',
    'Challenge sent. Now we wait.',
  ],
  askedYou: [
    'Someone wants to play you!',
    'You’ve been challenged.',
  ],
  theirMove: [
    'Their move. I’ll let you know when they go.',
    'Waiting on them.',
    'It’s their turn. You can leave this open.',
  ],
  friendMoved: [
    'They moved. Your turn.',
    'Your move.',
    'Okay, they went. Let’s see.',
  ],
  drawOffered: ['They’re offering a draw. Up to you.'],
  friendWin: [
    'You won! Good game.',
    'You beat your friend. Nice.',
  ],
  friendLose: [
    'They got this one. Rematch?',
    'Your friend won this time.',
  ],
};

export const SOUNDS = [
  [/Julio/g, 'Hoolio'], [/En passant|en passant/g, 'on pahsahnt'], [/Giuoco Piano/g, 'Jwoko Pyahno'],
  [/Alekhine/g, 'Alyekhin'], [/Réti/g, 'Raytee'], [/Grünfeld/g, 'Groonfeld'], [/Caro-Kann/g, 'Kahro-Kahn'],
];

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const VARS = { piece: PIECES, opening: OPENINGS };
// every clip: [id, words]
export function allLines() {
  const out = [];
  for (const [key, list] of Object.entries(LINES)) {
    list.forEach((t, i) => {
      const v = (t.match(/\{(\w+)\}/) || [])[1];
      if (!v) out.push([`${key}-${i}`, t]);
      else for (const x of VARS[v]) out.push([`${key}-${i}-${slug(x)}`, t.replace(`{${v}}`, x)]);
    });
  }
  return out;
}
// one line for a moment: { id, text }
const last = new Map();
export function line(key, vars = {}) {
  const list = LINES[key];
  if (!list) return null;
  let i = Math.floor(Math.random() * list.length);
  const seen = last.get(key) || [];
  for (let k = 0; k < list.length && seen.includes(i); k++) i = (i + 1) % list.length;
  last.set(key, [...seen, i].slice(-Math.max(1, Math.floor(list.length / 2))));
  const t = list[i];
  const v = (t.match(/\{(\w+)\}/) || [])[1];
  if (!v) return { id: `${key}-${i}`, text: t };
  const x = vars[v];
  if (!x) return null;
  return { id: `${key}-${i}-${slug(x)}`, text: t.replace(`{${v}}`, x) };
}
