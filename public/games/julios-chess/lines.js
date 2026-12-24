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
    'Oh! A visitor. Hang on, let me fix my hair.',
    'Welcome to my can. It’s bigger on the inside. It is not.',
    'You came back! I knew you would. I wrote it on the inside of the lid.',
    'Hey. I was just organizing my pawns. They keep rolling under things.',
    'Pull up a chair. I’d offer you one, but I’m using the can.',
    'Good to see you. It’s been quiet in here. Too quiet. Echoey.',
    'Ah, a fellow thinker. Pick someone to play. I’ll heckle. Lovingly.',
    'I’ve been practicing. Mostly against the lid. The lid is getting good.',
    'Welcome! Wipe your feet. Actually, don’t worry about it. I live in a can.',
    'I set up the board for you. Took me an hour. I don’t have hands.',
    'Who are we beating today? Or losing to. Both are fine. Mostly the first one.',
    'Oh good, you’re here. The knights were starting to get restless.',
  ],
  helloLate: [
    'It’s late. Perfect time for chess. Nobody’s watching. Except me.',
    'Can’t sleep either? Same. The can gets cold at night.',
  ],
  signedOut: ['Sign in and I’ll remember your games. And you can play your friends.'],
  noFriends: ['Add friends on Julio’s and you can play them right here.'],
  voiceOn: ['Ahem. Testing. Is this thing on?', 'There’s my voice. I was keeping it in the can.'],

  // what Julio thinks of each opponent, when you pick one
  meetPebble: [
    'Pebble! Pebble just learned that the horse goes in an L. Be gentle.',
    'Pebble is brand new. Pebble once tried to castle with a pawn. Respect.',
  ],
  meetBiscuit: [
    'Biscuit loves trading pieces. Biscuit would trade the board if it could.',
    'Biscuit. Sweet, crumbly, a little reckless. Watch your queen anyway.',
  ],
  meetMarlowe: [
    'Marlowe knows a few openings, then wings it. Very relatable.',
    'Marlowe plays like a jazz solo. Starts strong. Gets weird.',
  ],
  meetVesper: [
    'Vesper is quiet. Too quiet. Vesper waits for you to slip, then pounces.',
    'Vesper never blinks. I checked. For a long time. It got awkward.',
  ],
  meetAtlas: [
    'Atlas carries the whole board on his shoulders. Bring a snack. And a plan.',
    'Atlas is strong. Like, lifts weights strong. With the rooks.',
  ],
  meetJulio: [
    'Me? You want to play me? Okay. Climbing out of the can. Kind of.',
    'You’re challenging me, in my own can? Bold. I like it. I will not go easy.',
  ],

  // the game starts
  start: [
    'Alright. White moves first. That’s you. No pressure. Some pressure.',
    'The board is yours. Make the first move. I’ll be very quiet. Probably.',
    'Here we go. Remember: the pieces can smell fear.',
    'Fresh board. Clean slate. Let’s make a beautiful mess.',
    'Go on. Push a pawn. Any pawn. Okay, maybe not that one.',
    'Every great game starts with one move. So, you know. Do that.',
  ],
  startBlack: [
    'You’re black this time. They move first. We watch. We plan. We scheme.',
    'They go first. Take a breath. Look at the whole board. Then panic later.',
  ],
  startJulio: [
    'Okay. Me versus you. I’ll still coach you. That’s how confident I am.',
    'Full strength Julio. No hints from the other side of the board. Just kidding, I’ll still help.',
  ],
  startFriend: [
    'A game between friends! I’m just here for the snacks. No hints.',
    'Friend game. I’ll stay quiet. Mostly. I’ll make faces, though.',
  ],
  resume: [
    'Welcome back. The pieces didn’t move. I watched them the whole time.',
    'Right where we left it. I kept your seat warm. Well, metal-warm.',
    'Ah, you’re back. I was about to start playing both sides.',
    'Picking up where we left off. Your move, I think. I took a nap.',
  ],

  // your moves
  best: [
    'Oh, that’s the one! That’s exactly the one.',
    'Wow. Did you peek in my can? That’s what I would’ve played.',
    'Clean. Very clean. Somebody frame that move.',
    'Yes! I did a little spin in here. You can’t see it. It was good.',
    'Okay, show-off.',
    'That move made my hair stand up. More than usual.',
    'Chef’s kiss. I don’t have lips that work. But imagine it.',
    'Perfect. I’m not even going to say anything else. Okay one thing. Perfect.',
    'Big brain move. Huge. Your brain is the size of my can.',
    'Exactly right. You’re making this coaching thing easy.',
  ],
  good: [
    'Solid. Good, steady stuff.',
    'Nice. That works.',
    'I like it. Keep that up.',
    'Good move. The board approves. I asked it.',
    'Reasonable. Very reasonable. You’d be great at taxes.',
    'Yep, that’s fine. Nothing wrong with that at all.',
    'Smooth. Like a freshly washed can.',
    'Good. Keep your pieces working together.',
  ],
  inaccuracy: [
    'Hmm. Not bad. But there was something a little better. Look.',
    'Okay. It’s fine. It’s just not the best. Here’s what I had in mind.',
    'That’ll do. But I had my eye on something else. Over here.',
    'A little wobbly. Not a disaster. Just a wobble.',
    'Close! You were one idea away. Check out this one.',
  ],
  mistake: [
    'Ooh. Careful. That gives them something nice.',
    'Hmm. Not that one. I’d have gone here instead.',
    'That one’s going to sting a bit. Look what they can do now.',
    'Yikes. Small yikes. Medium yikes. Watch out.',
    'Hmm. My can just made a worried noise.',
    'Not your best. You can still fight. Keep your eyes open.',
  ],
  blunder: [
    'Oh no. Oh no no no. I can’t look. Okay I looked. Oof.',
    'Ouch! That hurt me, and I’m made of metal.',
    'Uh oh. That piece is in trouble. Big trouble.',
    'I had to duck into the can for that one.',
    'Hoo boy. They’re going to love that. We are not.',
    'Oof. Deep breath. Even the best players do that sometimes. Not often. But sometimes.',
    'Oh dear. I’m going to pretend that was a strategy.',
    'Whoa! Hold on. That leaves something hanging.',
  ],
  missedMate: [
    'There was checkmate! Right there! I’m not mad. I’m just a little loud.',
    'You had mate! It was sitting right there, waving at you.',
  ],
  threat: ['They can take your {piece} now. Watch it.'],
  mateThreat: ['Careful! They have checkmate coming.', 'Watch out. They’re close to checkmate. Very close.'],
  hanging: ['Your {piece} is hanging. Nobody’s guarding it.'],

  // their moves
  freebie: [
    'Psst. Look what they just left lying around.',
    'Wait. Did they just leave something hanging? Look carefully.',
    'Ooh. They slipped. There’s something free on the board.',
    'I see a present on the board. Unwrap it.',
  ],
  theyCapture: [
    'Hey! They took one. Rude.',
    'They grabbed a piece. Let’s get it back.',
    'Ah, they took that. Okay. We regroup.',
    'Gone. I’ll hold a tiny funeral later.',
  ],
  youCapture: [
    'Got one!',
    'Yoink!',
    'Snatched it. Into the box it goes.',
    'Bye bye. Thanks for playing.',
    'Mine now. Finders keepers.',
    'That one’s off the board. Nice.',
  ],
  youCaptureQueen: [
    'You took the queen! The queen! I’m screaming. Quietly. In a can.',
    'Their queen! Oh, that’s huge. That’s gigantic.',
  ],
  loseQueen: [
    'Our queen! No! She was so young.',
    'They got the queen. Okay. Big loss. Not over yet.',
  ],
  check: [
    'Check! Make them sweat.',
    'Check. Their king just felt a breeze.',
    'Check! Love it. Knock knock.',
  ],
  inCheck: [
    'You’re in check. Get that king out of there.',
    'Check on you. Block it, move it, or take it.',
    'Uh oh, check. Your king needs a hand.',
  ],
  castle: [
    'Castled. Your king is tucked in nice and cozy.',
    'Castled! The king moves into his little house. Very smart.',
    'King safe. Rook awake. Beautiful.',
  ],
  enPassant: [
    'En passant! You actually did it! The rarest move in chess!',
    'Ooh, en passant! The pawn sneak attack. I love this one.',
  ],
  promote: [
    'Promotion! The little pawn grew up. I’m tearing up.',
    'A brand new queen! All the way from the start. What a journey.',
    'Pawn to queen. From nothing to everything. That’s the dream.',
  ],
  underpromote: [
    'You picked a {piece} instead of a queen? Bold. Weird. I respect it.',
  ],
  opening: ['Ooh, the {opening}. Fancy.', 'This is the {opening}. You’ve been reading.'],

  // hints, in two steps
  hint1: [
    'Look at your {piece}. It wants to do something.',
    'Your {piece} is getting restless. Give it a job.',
    'Psst. Your {piece}. That’s all I’m saying.',
  ],
  hint2: [
    'Right there. You didn’t hear it from me.',
    'That square. Trust me. Trust the can.',
    'There. That’s the one.',
  ],
  hintMate: ['There’s checkmate on the board. Find it. You can do it.'],
  hintNone: ['Honestly? Almost anything works here. Go with your gut.'],
  undo: [
    'Take it back? Sure. I didn’t see anything. My eyes were closed.',
    'Rewind! Nobody saw. Except the pawns. They won’t talk.',
    'Do over. Everybody gets one. Or several. I’m not counting.',
  ],
  idle: [
    'Take your time. I’ve got nowhere to be. I live here.',
    'Thinking hard? I can hear the gears from in here.',
    'Hello? Still there? I’ll just hum to myself.',
    'No rush. Chess is a slow sport. Slower than me getting out of this can.',
    'Hmm. I spy a good move. I won’t say where. Unless you ask.',
  ],
  thinking: [
    'They’re thinking. Look at them think.',
    'Hmm, they’re plotting something.',
    'Their turn. Let’s see what they do.',
  ],

  // when you poke Julio
  poke: [
    'Hey! That tickles.',
    'Yes? Can I help you?',
    'Boop. You booped me.',
    'Please don’t knock on the can. It echoes.',
    'I’m not a button! Okay, I’m a little bit of a button.',
    'You found my ticklish spot. It’s everywhere. I’m all face.',
    'Personal space! I have very little. It’s a can.',
    'Ow. Just kidding. I’m fine. I’m very sturdy.',
    'Did you need something? A hint? A hug? I can only do one.',
    'If you keep poking me, I’ll start narrating your moves. Dramatically.',
    'I was in the middle of a thought. It’s gone now. It was about pawns.',
    'Hello again. You’re persistent. Good quality in a chess player.',
  ],

  // the end
  win: [
    'You won! I’d put this on the fridge, but I don’t have a fridge. I have a can.',
    'Checkmate! Look at you! Look at you go!',
    'Victory! I’m doing a dance in here. It’s mostly wobbling.',
    'You did it! That was really good. I mean it. I never lie. I can’t, it echoes.',
    'Winner! Somebody get this person a trophy. Or a nice can.',
  ],
  winJulio: [
    'You beat me. At full strength. I need a moment. In the can.',
    'Okay. You beat me. Fair and square. Don’t tell the pawns.',
  ],
  lose: [
    'They got us this time. Want to run it back?',
    'Ah, tough one. You played some really good moves, though.',
    'Not this time. But hey, every loss teaches you something. Usually humility.',
    'They won. But I saw some great ideas from you. Rematch?',
  ],
  loseJulio: [
    'Good game! I’ve had a lot of time to practice in here. A lot of time.',
    'I win! Sorry. Not sorry. A little sorry. Want a rematch?',
  ],
  draw: [
    'A draw! Nobody wins, nobody loses. Everybody goes home confused.',
    'Draw. Honestly? That’s respectable.',
  ],
  stalemate: [
    'Stalemate! Their king can’t move, but it’s not in check. It’s a draw. Chess is weird.',
  ],
  resigned: [
    'You gave up? Okay. Sometimes you just need a fresh board.',
    'White flag. No shame in it. Let’s go again.',
  ],
  review: [
    'Let me look back through the game.',
    'Okay, let’s rewind the tape.',
  ],
  reviewGood: [
    'That was a really clean game. I barely had to say anything.',
    'Honestly, great stuff. Hardly any slips at all.',
  ],
  reviewSome: [
    'Pretty good! A couple of moves slipped. Here’s the biggest one.',
    'Some great moves in there. And one I want to show you.',
  ],
  reviewMany: [
    'A few bumps in that one. Here’s the move that changed everything.',
    'Okay, this is the moment where it turned. Look.',
  ],

  // friends
  waitingFriend: ['The board’s set up. Just waiting for them to say yes.'],
  askedYou: ['Someone wants a game! You in?'],
  theirMove: ['Their move. Go grab a snack. I’ll wait.', 'Waiting on them. I’ll keep an eye on the board.'],
  friendMoved: ['They moved! Your turn.', 'Ding! They made their move.'],
  drawOffered: ['They’re offering a draw. Up to you.'],
  friendWin: ['You won! Good game. Very good game.'],
  friendLose: ['They got this one. Rematch? Rematch.'],
};

// spoken only: how a few words should sound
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
