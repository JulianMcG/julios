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
    'Oh hey. I was just talking to the rook. Don’t tell the bishop.',
    'You’re here! Quick, act natural. The pawns think I’m in charge.',
    'I’ve been thinking about chess all day. And also lunch. Mostly chess.',
    'Welcome to the finest chess club in any can, anywhere.',
    'Ah, my favorite person. Don’t tell the others. There are no others.',
    'I polished every piece while you were gone. Twice. I had time.',
    'Ready to think hard and make faces at the board? Me too.',
    'I was just about to play myself. I always win. I also always lose.',
  ],
  helloLate: [
    'It’s late. Perfect time for chess. Nobody’s watching. Except me.',
    'Can’t sleep either? Same. The can gets cold at night.',
    'Late night chess. The best chess. The sleepiest chess.',
    'Oh, it’s you. I was almost asleep. Almost. Let’s play.',
  ],
  coachOn: ['I’ll be right here. Tips, hints, take-backs. The works.', 'Coaching mode. I’ve got my whistle. I don’t have a whistle.'],
  coachOff: ['On your own? Okay. I’ll just watch. Quietly. Mostly.', 'No help this time. I’ll be over here, biting my lid.'],
  signedOut: ['Sign in and I’ll remember your games. And you can play your friends.'],
  noFriends: ['Add friends on Julio’s and you can play them right here.'],
  voiceOn: ['Ahem. Testing. Is this thing on?', 'There’s my voice. I was keeping it in the can.', 'And we’re back. Did you miss me? Don’t answer that.'],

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
    'Fresh board. Clean slate. Nobody’s blundered anything yet.',
    'Okay. Deep breath. Fingers ready. I don’t have fingers. You go.',
    'Middle of the board is the good stuff. Just a tip. Free of charge.',
    'Every piece is home. Let’s go make a mess.',
    'Here we go. I believe in you. I’ve believed in worse.',
  ],
  startBlack: [
    'You’re black this time. They move first. We watch. We plan. We scheme.',
    'They go first. Take a breath. Look at the whole board. Then panic later.',
    'Black pieces. Very stylish. Very mysterious. Let them come to us.',
    'We go second. That just means we get to see their plan first.',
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
    'Back already? The board missed you. I could tell.',
    'Right where we left it. Nobody touched anything. I swear.',
    'Ah, this one. I’ve been thinking about it. A lot. Too much.',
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
    'That’s the move! I’d clap if I had hands. Imagine clapping.',
    'Perfect. I’m writing that one down. On the can.',
    'Oh, you found it! I was hoping you’d see that.',
    'Chef’s kiss. Can’s kiss. Whatever. It was great.',
    'Exactly what I would’ve played. Which makes you a genius. Like me.',
    'Wow. Okay. Who taught you that? Was it me? It was me.',
    'Textbook. If the textbook lived in a can.',
    'Yes! That’s the kind of move that makes my lid rattle.',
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
    'Nice and tidy. I like it.',
    'That works. Steady hands. Well, steady hand.',
    'Good move. Nothing fancy. Fancy is overrated.',
    'Yep. That’s a real chess move right there.',
    'Smart. You’re making this look easy.',
    'I see what you’re doing. I like what you’re doing.',
  ],
  inaccuracy: [
    'Hmm. Not bad. But there was something a little better. Look.',
    'Okay. It’s fine. It’s just not the best. Here’s what I had in mind.',
    'That’ll do. But I had my eye on something else. Over here.',
    'A little wobbly. Not a disaster. Just a wobble.',
    'Close! You were one idea away. Check out this one.',
    'Close. There was a slightly shinier move. Look.',
    'Fine, but you left a little something on the table.',
    'Not quite the best. Still standing, though.',
    'Hmm. Okay. I’d have gone the other way. Look at this.',
  ],
  mistake: [
    'Ooh. Careful. That gives them something nice.',
    'Hmm. Not that one. I’d have gone here instead.',
    'That one’s going to sting a bit. Look what they can do now.',
    'Yikes. Small yikes. Medium yikes. Watch out.',
    'Hmm. My can just made a worried noise.',
    'Not your best. You can still fight. Keep your eyes open.',
    'Uh oh. That’s going to cost something.',
    'Oof. They might not notice. They might notice.',
    'That one hurts a little. Let’s keep our eyes open.',
    'Hmm. That opens a door you probably wanted closed.',
    'Wait. Wait. Okay, it happened. We move on.',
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
    'Nooo. My can is shaking. Is the can shaking? It’s shaking.',
    'I’m just going to sit here quietly for a second.',
    'That was a big one. It’s okay. Everyone does it. I did it last Tuesday.',
    'Oh, that piece is gone. Wave goodbye.',
    'I felt that one in my lid.',
  ],
  missedMate: [
    'There was checkmate! Right there! I’m not mad. I’m just a little loud.',
    'You had mate! It was sitting right there, waving at you.',
    'You had checkmate! It was right there, waving at you!',
    'There was a whole checkmate sitting there. It’s gone now. It left.',
  ],
  threat: ['They can take your {piece} now. Watch it.', 'Heads up. Your {piece} is in trouble.', 'Something is looking at your {piece}. Hungrily.'],
  mateThreat: ['Careful! They have checkmate coming.', 'Watch out. They’re close to checkmate. Very close.', 'Uh oh. Checkmate is coming unless you do something.', 'They’re one move away from checkmate. Look around your king.'],
  hanging: ['Your {piece} is hanging. Nobody’s guarding it.', 'Your {piece} is all alone out there. Nobody’s got its back.', 'Psst. Your {piece}. It’s just sitting there for free.'],

  // their moves
  freebie: [
    'Psst. Look what they just left lying around.',
    'Wait. Did they just leave something hanging? Look carefully.',
    'Ooh. They slipped. There’s something free on the board.',
    'I see a present on the board. Unwrap it.',
    'Ooh. Something’s free. Look closely.',
    'They left a piece out. That’s just rude of them. Take it.',
    'Free stuff on the board! My favorite kind of stuff.',
    'Look! An unguarded piece. Finders keepers.',
  ],
  theyCapture: [
    'Hey! They took one. Rude.',
    'They grabbed a piece. Let’s get it back.',
    'Ah, they took that. Okay. We regroup.',
    'Gone. I’ll hold a tiny funeral later.',
    'They took one. We’ll get it back. Probably.',
    'Hey, put that back! No? Okay.',
    'One down. Lots more where that came from.',
    'Ouch. That one was my favorite.',
  ],
  youCapture: [
    'Got one!',
    'Yoink!',
    'Snatched it. Into the box it goes.',
    'Bye bye. Thanks for playing.',
    'Mine now. Finders keepers.',
    'That one’s off the board. Nice.',
    'Thank you very much!',
    'Gotcha!',
    'Clean capture. Very clean.',
    'Snack time.',
    'One less thing to worry about.',
    'Ours now. Thank you, next.',
    'See ya!',
  ],
  youCaptureQueen: [
    'You took the queen! The queen! I’m screaming. Quietly. In a can.',
    'Their queen! Oh, that’s huge. That’s gigantic.',
    'The queen is down! Long live us!',
    'You got their queen! I need to lie down. In the can. I’m already in the can.',
  ],
  loseQueen: [
    'Our queen! No! She was so young.',
    'They got the queen. Okay. Big loss. Not over yet.',
    'Our queen! I’m not crying. It’s can condensation.',
    'They took the queen. We fight on. Bravely. Sadly.',
  ],
  check: [
    'Check! Make them sweat.',
    'Check. Their king just felt a breeze.',
    'Check! Love it. Knock knock.',
    'Check! Knock knock.',
    'Check! Their king just got a surprise.',
    'Check! Ooh, they hate that.',
  ],
  inCheck: [
    'You’re in check. Get that king out of there.',
    'Check on you. Block it, move it, or take it.',
    'Uh oh, check. Your king needs a hand.',
    'Check on you! Move the king, block it, or take the attacker.',
    'They’re poking your king. Deal with it first.',
    'Your king is under attack. Everything else can wait.',
  ],
  castle: [
    'Castled. Your king is tucked in nice and cozy.',
    'Castled! The king moves into his little house. Very smart.',
    'King safe. Rook awake. Beautiful.',
    'Castled. King’s in the castle. Rook’s out to play.',
    'Safety first. Love to see it.',
    'A tucked-in king is a happy king.',
  ],
  enPassant: [
    'En passant! You actually did it! The rarest move in chess!',
    'Ooh, en passant! The pawn sneak attack. I love this one.',
    'En passant! I didn’t think anyone actually knew that move.',
    'En passant! The sneaky pawn move! You’re a legend.',
  ],
  promote: [
    'Promotion! The little pawn grew up. I’m tearing up.',
    'A brand new queen! All the way from the start. What a journey.',
    'Pawn to queen. From nothing to everything. That’s the dream.',
    'Pawn to queen! Zero to hero.',
    'The pawn made it all the way. Rags to riches.',
    'New queen! She’s fresh off the bottom row.',
  ],
  underpromote: [
    'You picked a {piece} instead of a queen? Bold. Weird. I respect it.',
    'A {piece}? Interesting. Very, very interesting.',
  ],
  opening: ['Ooh, the {opening}. Fancy.', 'This is the {opening}. You’ve been reading.', 'The {opening}! Somebody’s been studying.'],

  // hints, in two steps
  hint1: [
    'Look at your {piece}. It wants to do something.',
    'Your {piece} is getting restless. Give it a job.',
    'Psst. Your {piece}. That’s all I’m saying.',
    'Your {piece} has a good idea. Ask it nicely.',
    'Try moving your {piece}. Trust me. Mostly.',
  ],
  hint2: [
    'Right there. You didn’t hear it from me.',
    'That square. Trust me. Trust the can.',
    'There. That’s the one.',
    'That square. Right there. I’m pointing with my face.',
    'Here. Just do it before I change my mind.',
    'See the arrow? Follow the arrow.',
  ],
  hintMate: ['There’s checkmate on the board. Find it. You can do it.', 'There’s a checkmate hiding here. Hunt it down.'],
  hintNone: ['Honestly? Almost anything works here. Go with your gut.', 'Nothing special to find. Just make a solid move.'],
  undo: [
    'Take it back? Sure. I didn’t see anything. My eyes were closed.',
    'Rewind! Nobody saw. Except the pawns. They won’t talk.',
    'Do over. Everybody gets one. Or several. I’m not counting.',
    'Rewind! We never speak of it again.',
    'Taking it back. Time travel is easy when you live in a can.',
    'Do over! Everyone gets one. Or a few.',
  ],
  idle: [
    'Take your time. I’ve got nowhere to be. I live here.',
    'Thinking hard? I can hear the gears from in here.',
    'Hello? Still there? I’ll just hum to myself.',
    'No rush. Chess is a slow sport. Slower than me getting out of this can.',
    'Hmm. I spy a good move. I won’t say where. Unless you ask.',
    'Still thinking? Good. Thinking is good. Not thinking is how I ended up in a can.',
    'I’ll hum something. Hmm hmm hmm. Okay, I’ll stop.',
    'The pieces are getting sleepy. One of them yawned.',
    'No rush. I counted the dents in my can. There are forty one.',
    'Take your time. Every move counts. Some more than others.',
    'Want a hint? The light bulb is right there. Just saying.',
  ],
  thinking: [
    'They’re thinking. Look at them think.',
    'Hmm, they’re plotting something.',
    'Their turn. Let’s see what they do.',
    'They’re calculating. I can hear the gears.',
    'Hmm. They’re plotting something.',
    'Shh. Big brain at work. Not mine. Theirs.',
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
    'Watch the hair!',
    'That’s my can! Don’t knock on the can!',
    'Okay, okay, I’m paying attention!',
    'Do that again and I’m closing the lid.',
    'Hehe. Stop. No, keep going.',
    'Beep boop. I’m kidding. I’m not a robot. I’m a guy in a can.',
    'You’re supposed to touch the pieces, not me!',
    'Hello? Yes? Can I help you?',
  ],

  // the end
  win: [
    'You won! I’d put this on the fridge, but I don’t have a fridge. I have a can.',
    'Checkmate! Look at you! Look at you go!',
    'Victory! I’m doing a dance in here. It’s mostly wobbling.',
    'You did it! That was really good. I mean it. I never lie. I can’t, it echoes.',
    'Winner! Somebody get this person a trophy. Or a nice can.',
    'Victory! The pawns are throwing a parade. A tiny parade.',
    'You won! I’m doing a little dance in here. You can’t see it. Trust me.',
    'That’s a win! Screenshot it. Frame it. Hang it on a can.',
    'Checkmate! You’re officially smarter than a bot. Congrats.',
  ],
  winJulio: [
    'You beat me. At full strength. I need a moment. In the can.',
    'Okay. You beat me. Fair and square. Don’t tell the pawns.',
    'You beat me! Fine. FINE. Good game. Rematch.',
  ],
  lose: [
    'They got us this time. Want to run it back?',
    'Ah, tough one. You played some really good moves, though.',
    'Not this time. But hey, every loss teaches you something. Usually humility.',
    'They won. But I saw some great ideas from you. Rematch?',
    'They got us. We’ll learn from it. And then we’ll get them.',
    'Losing is just winning that hasn’t happened yet.',
    'Tough one. Shake it off. Literally. I’m shaking my can.',
    'Okay, that one stung. Next one’s ours.',
  ],
  loseJulio: [
    'Good game! I’ve had a lot of time to practice in here. A lot of time.',
    'I win! Sorry. Not sorry. A little sorry. Want a rematch?',
    'I win! Sorry. Not sorry. A little sorry. Play again?',
  ],
  draw: [
    'A draw! Nobody wins, nobody loses. Everybody goes home confused.',
    'Draw. Honestly? That’s respectable.',
    'A draw. Everyone shakes hands. Well, you shake. I nod.',
    'Nobody won! Which means nobody lost! Glass half full.',
  ],
  stalemate: [
    'Stalemate! Their king can’t move, but it’s not in check. It’s a draw. Chess is weird.',
    'Stalemate! So close, yet so draw.',
  ],
  resigned: [
    'You gave up? Okay. Sometimes you just need a fresh board.',
    'White flag. No shame in it. Let’s go again.',
    'Throwing in the towel? I’ll keep the towel. It’s cozy in here.',
  ],
  review: [
    'Let me look back through the game.',
    'Okay, let’s rewind the tape.',
    'Okay. Let’s rewind the tape and see what happened.',
  ],
  reviewGood: [
    'That was a really clean game. I barely had to say anything.',
    'Honestly, great stuff. Hardly any slips at all.',
    'Honestly? Hardly any mistakes. I’m impressed. I’m never impressed.',
  ],
  reviewSome: [
    'Pretty good! A couple of moves slipped. Here’s the biggest one.',
    'Some great moves in there. And one I want to show you.',
    'Mostly great! One moment I want to show you, though.',
  ],
  reviewMany: [
    'A few bumps in that one. Here’s the move that changed everything.',
    'Okay, this is the moment where it turned. Look.',
    'That one got messy. Let me show you where it started.',
  ],

  // friends
  waitingFriend: ['The board’s set up. Just waiting for them to say yes.'],
  askedYou: ['Someone wants a game! You in?'],
  theirMove: ['Their move. Go grab a snack. I’ll wait.', 'Waiting on them. I’ll keep an eye on the board.', 'They’re taking their time. Good chess takes time. Or they’re eating.', 'Their turn. Go stretch. I can’t, but you can.'],
  friendMoved: ['They moved! Your turn.', 'Ding! They made their move.', 'Your friend made a move! Let’s see what they did.', 'Your move! They’ve been waiting. Patiently. Probably.'],
  drawOffered: ['They’re offering a draw. Up to you.'],
  friendWin: ['You won! Good game. Very good game.', 'You beat your friend! Don’t brag. Okay, brag a little.'],
  friendLose: ['They got this one. Rematch? Rematch.', 'Your friend got you this time. There’s always next game.'],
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
