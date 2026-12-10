// What every game actually plays like, sorted by hand: kind of game -> games.
// The categories in games.json miss 154 games and its tags are only words from
// the descriptions, so recommendations lean on this instead. A new game should
// be added to every kind that fits ("hit" = well known, a safe first suggestion);
// one that isn't here is still matched by its description and categories.
export default {
  'hit': `
    slope 1v1-lol 2048 run-3 moto-x3m happy-wheels super-mario-64 minecraft-classic paper-io-2 smash-karts
    shell-shockers geometry-dash retro-bowl basketball-legends cookie-clicker papas-freezeria papas-pizzaeria
    bloons-tower-defense-5 plants-vs-zombies vex-7 stickman-hook drift-hunters temple-run crossy-road
    jetpack-joyride flappy-bird friday-night-funkin granny tank-trouble duck-life-4
    henry-stickmin-escaping-the-prison rooftop-snipers territorial infinite-craft wordle-unlimited
    google-snake uno 8-ball-pool cut-the-rope angry-birds fruit-ninja doom getaway-shootout
    madalin-stunt-car-2 stumble-guys learn-to-fly red-ball-4 bitlife pizza-tower tag eggy-car hole-io
    bob-the-robber baldis-basics block-blast house-of-hazards pokemon-emerald the-impossible-quiz age-of-war
    melon-sandbox bloxorz chess pac-man`,
  'runner': `
    slope slope-2 slope-run run-2 run-3 run-dude ninja-run temple-run tom-and-jerry-run super-mario-run
    jetpack-joyride rolling-sky color-tunnel geometry-dash geometry-dash-lite geometry-dash-wave knight-dash
    flood-runner-4 extreme-pamplona jelly-shift flappy-bird doodle-jumping-christmas helix-jump crossy-road
    cross-that-road flippy-race sleepy-knight deepest-sword stickman-boost easy-joe`,
  'platformer': `
    run-2 run-3 geometry-dash geometry-dash-lite geometry-dash-wave super-mario-64 super-mario-bros-63
    super-mario-run cat-mario vex vex-7 red-ball-3 red-ball-4 red-ball-forever-2 short-life happy-wheels
    final-ninja final-ninja-0 deepest-sword the-worlds-hardest-game-1 the-worlds-hardest-game-3
    bad-ice-cream-1 donkey-kong sonic-the-hedgehog crash-bandicoot pizza-tower stickman-hook climb-over-it
    eparkour-io papa-louie-2-when-burgers-attack papa-louie-night-hunt-2 papa-louie-when-pizzas-attack
    money-movers-1 money-movers-2 money-movers-3 bob-the-robber bob-the-robber-2 bob-the-robber-3
    bob-the-robber-4-france bob-the-robber-4-japan bob-the-robber-5 sticky-sorcerer icy-purplehead
    silly-sausage intrusion starcat pixel-journey sleepy-knight getaway-ninja super-sneak fault-line
    last-horizon legend-of-the-golden-robot adam-and-eve-1 duck-life-4 doodle-jumping-christmas sticky-road
    easy-joe stumble-guys in-drmzzz monkey-island`,
  'rage': `
    the-worlds-hardest-game-1 the-worlds-hardest-game-3 geometry-dash geometry-dash-lite geometry-dash-wave
    cat-mario flappy-bird climb-over-it qwop happy-wheels vex vex-7 short-life deepest-sword
    the-impossible-quiz slope slope-2 press-the-button easy-joe`,
  'shooter': `
    1v1-lol 10-more-bullets 13-days-in-hell a-gun-in-time acid-rain awesome-tanks-2 brawl-stars
    call-of-duty-wwii doom doom-2 doom-3 dead-samurai getaway-shootout half-life-1 heist
    insectonator-zombie-mode intrusion mr-bullet n-gon noob-vs-zombie pixel-gun-apocalypse-2 portal-defenders
    quake rage rebuild rooftop-snipers superhot-line-miami shell-shockers shoot-the-guy stickman-army-warriors
    tactical-assassin-1 tactical-assassin-3 time-shooter-3 ultrakill wolfenstein xtreme-good-guys-vs-bad
    zombie-derby zombie-derby-2 zombie-shooter zombie-shooter-game zombotron-2-time-machine apple-shooter
    archery-io tank-mayhem tank-trouble tank-wars tanks-io the-binding-of-isaac-wrath-of-the-lamb tomb-raider
    hunter-assassin-2 combat-penguin pixel-on-titan cannon-shot awesome-pirates raft-wars-1 raft-wars-2
    starblast-io wings-io color-shoot road-fury special-rescue-team grand-theft-auto-advance murder`,
  'fps': `
    1v1-lol call-of-duty-wwii doom doom-2 doom-3 half-life-1 pixel-gun-apocalypse-2 quake superhot-line-miami
    shell-shockers time-shooter-3 ultrakill wolfenstein rage 13-days-in-hell zombie-shooter`,
  'zombie': `
    13-days-in-hell insectonator-zombie-mode noob-vs-zombie pixel-gun-apocalypse-2 plants-vs-zombies rebuild
    zombie-derby zombie-derby-2 zombie-shooter zombie-shooter-game zombotron-2-time-machine
    papa-louie-night-hunt-2 pandemic-2 christmas-defense`,
  'fighting': `
    bad-time-simulator boxing-random clanker combat-penguin dead-samurai dead-samurai-2 death-souls
    dragon-ball-z element-fighters fatal-fighters iron-snout legendary-warrior newground-rumble one-piece
    pixel-fighter stickman-boxing street-fighter supreme-dueslist-stickman superhero-league skill-fite-io
    monster-arena ninja-painter final-ninja hands-of-war sinjid-shadow-of-the-warrior go-battle-io
    prince-of-war-2 stickman-army-warriors rooftop-snipers super-sneak mini-battles kirby-bomberman
    getaway-ninja`,
  'racing': `
    burnout-drift-3 crazy-for-speed drift-escape drift-hunters eggy-car eggy-car-2 extreme-bikers flippy-race
    gto-drift madalin-stunt-car-2 moto-x3m nascar neon-racer pixel-road-taxi-depot road-fury slow-roads
    smash-karts smashy-road world-of-karts zombie-derby zombie-derby-2 sticky-road happy-wheels`,
  'sports': `
    1-on-1-soccer 3d-air-hockey 4th-of-july-baseball 8-ball-pool adam-and-eve-golf basket-bros
    basketball-legends boxing-random cricket extreme-baseball fifa-07 foos-ball football-legends fun-football
    go-bowling golf-battles hockey-legends pinch-hitter-3 retro-bowl soccer-physics sports-heads-tennis
    stick-figure-badminton street-jam-basketball table-tennis-tournament top-basketball volley-random
    volleyball-challenge stickman-boxing generic-fishing-game lemon-break archery-io beachball-online`,
  'twoplayer': `
    1-on-1-soccer 3d-air-hockey 8-ball-pool basket-bros basketball-legends battle-ship bomb-it boxing-random
    checkers chess connect-four dead-samurai-2 football-legends getaway-shootout getaway-ninja hockey-legends
    house-of-hazards mini-battles mini-head-party money-movers-1 money-movers-2 money-movers-3 rooftop-snipers
    soccer-physics sports-heads-tennis supreme-dueslist-stickman tag tank-trouble tank-wars tic-tac-toe uno
    volley-random 1v1-lol foos-ball bad-ice-cream-1 golf-battles newground-rumble table-tennis-tournament
    monopoly jenga`,
  'io': `
    agario-lite archery-io curvefever-io evoworld-io go-battle-io grix-io hexanaut-io hole-io office-io
    paper-io-2 skill-fite-io snake-io starblast-io starve-io survivor-io tanks-io territorial tinywar-io
    tyran-io wings-io eparkour-io 1v1-lol smash-karts shell-shockers stumble-guys brawl-stars basket-bros`,
  'territory': `
    territorial paper-io-2 hexanaut-io curvefever-io tinywar-io pac-xon-deluxe hole-io snake-io agario-lite
    google-snake`,
  'tower-defense': `
    bloons-tower-defense-1 bloons-tower-defense-2 bloons-tower-defense-3 bloons-tower-defense-4
    bloons-tower-defense-5 christmas-defense endless-siege kingdom-defense minecraft-tower-defense-1
    minecraft-tower-defense-2 neighborhood-defense plants-vs-zombies age-of-war age-of-war-2 portal-defenders
    clash-of-orcs ships-vs-monsters`,
  'strategy': `
    age-of-war age-of-war-2 awesome-pirates battle-ship checkers chess clash-of-orcs dune-2 endless-siege
    hands-of-war kingdom-defense mobs-inc monopoly pandemic-2 plants-vs-zombies rebuild territorial tinywar-io
    tyran-io corporation-inc prince-of-war-2 stickman-army-warriors merge-world dynamons-world
    ships-vs-monsters monster-arena the-oregon-trail`,
  'puzzle': `
    10x10 2048 block-blast bloxorz candy-crush color-pixel-art connect-four cut-the-rope draw-in
    draw-the-bridge bridge-designer factory-balls fruit-ninja glitch-buster google-solitaire hangman
    happy-glass haunt-the-house hero-rescue house-painter infinite-craft julios-minesweeper must-pop-words
    pac-xon-deluxe press-the-button red-ball-4 silly-sausage there-is-no-game the-impossible-quiz
    find-the-daniel wordle-unlimited worldle worldle-unlimited number-munchers 100-balls angry-birds
    merge-world ninja-painter grow-tower devilish-hairdresser farafalla bloom mr-bullet murder`,
  'blocks': `
    10x10 2048 block-blast candy-crush merge-world bloxorz julios-minesweeper 100-balls grow-tower`,
  'word': `
    family-feud google-feud hangman must-pop-words number-munchers the-impossible-quiz wordle-unlimited
    worldle worldle-unlimited infinite-craft the-oregon-trail`,
  'board': `
    8-ball-pool battle-ship casino-collection-3in1 checkers chess connect-four google-solitaire
    governor-of-poker idle-dice jenga julios-minesweeper las-vegas-blackjack las-vegas-poker
    las-vegas-roulette monopoly tic-tac-toe uno`,
  'casino': `
    casino-collection-3in1 governor-of-poker idle-dice las-vegas-blackjack las-vegas-poker las-vegas-roulette`,
  'management': `
    papas-bakeria papas-burgeria papas-cheeseria papas-cupcakeria papas-donuteria papas-freezeria
    papas-hot-doggeria papas-pancakeria papas-pastaria papas-pizzaeria papas-scooperia papas-sushiria
    papas-taco-mia papas-wingeria corporation-inc jacksmith mcdonalds-videogame supermarket-simulator
    devilish-hairdresser pixel-road-taxi-depot mobs-inc`,
  'cooking': `
    papas-bakeria papas-burgeria papas-cheeseria papas-cupcakeria papas-donuteria papas-freezeria
    papas-hot-doggeria papas-pancakeria papas-pastaria papas-pizzaeria papas-scooperia papas-sushiria
    papas-taco-mia papas-wingeria`,
  'clicker': `
    camcad-clicker cookie-clicker daniel-clicker idle-dice more-ore pizza-clicker spacebar-clicker
    dig-to-china merge-world piñata-master mobs-inc grow-tower kick-the-buddy`,
  'horror': `
    13-days-in-hell baldis-basics granny murder necromany first-day-at-school i-have-1-day squid-game-2
    press-the-button haunt-the-house garfields-scary-scavenger-hunt garfields-scary-scavenger-hunt-2
    the-binding-of-isaac-wrath-of-the-lamb hello-guy eggman-game`,
  'adventure': `
    adam-and-eve-1 adam-and-eve-2 adam-and-eve-3 adam-and-eve-4 adam-and-eve-5-part-1 adam-and-eve-5-part-2
    adam-and-eve-6 adam-and-eve-7 adam-and-eve-8 adam-and-eve-sleepwalker adam-and-eve-snow castaway
    castaway-2 first-day-at-school garfields-scary-scavenger-hunt garfields-scary-scavenger-hunt-2
    henry-stickmin-breaking-the-bank henry-stickmin-escaping-the-prison henry-stickmin-fleeing-the-complex
    henry-stickmin-infiltrating-the-airship henry-stickmin-stealing-the-diamond i-have-1-day monkey-island
    pokemon-emerald pokemon-fire-red super-mario-64 super-mario-bros-63 tomb-raider the-oregon-trail
    the-beatles-adventures-in-pepperland the-little-giant pixel-journey julios-the-game
    legend-of-the-golden-robot minecraft paper-minecraft we-become-what-we-behold crash-bandicoot
    sonic-the-hedgehog grand-theft-auto-advance fault-line squid-game-2`,
  'pointclick': `
    adam-and-eve-1 adam-and-eve-2 adam-and-eve-3 adam-and-eve-4 adam-and-eve-5-part-1 adam-and-eve-5-part-2
    adam-and-eve-6 adam-and-eve-7 adam-and-eve-8 adam-and-eve-sleepwalker adam-and-eve-snow
    first-day-at-school garfields-scary-scavenger-hunt garfields-scary-scavenger-hunt-2
    henry-stickmin-breaking-the-bank henry-stickmin-escaping-the-prison henry-stickmin-fleeing-the-complex
    henry-stickmin-infiltrating-the-airship henry-stickmin-stealing-the-diamond i-have-1-day monkey-island
    there-is-no-game we-become-what-we-behold haunt-the-house find-the-daniel hero-rescue whack-your-boss
    whack-your-ex`,
  'rpg': `
    castaway castaway-2 clash-of-orcs death-souls dynamons-world hands-of-war jacksmith legendary-warrior
    monster-arena pokemon-emerald pokemon-fire-red prince-of-war-2 sinjid-shadow-of-the-warrior
    the-binding-of-isaac-wrath-of-the-lamb necromany survivor-io awesome-pirates rebuild`,
  'sandbox': `
    minecraft minecraft-classic paper-minecraft melon-sandbox infinite-craft kick-the-buddy bitlife
    julios-the-game crazy-cattle-3d happy-wheels starve-io slow-roads santa-tracker`,
  'survival': `
    starve-io survivor-io rebuild the-oregon-trail paper-minecraft minecraft evoworld-io noob-vs-zombie
    effing-worms miami-shark squid-game-2`,
  'stealth': `
    bob-the-robber bob-the-robber-2 bob-the-robber-3 bob-the-robber-4-france bob-the-robber-4-japan
    bob-the-robber-5 hunter-assassin-2 heist super-sneak murder tactical-assassin-1 tactical-assassin-3
    money-movers-1 money-movers-2 money-movers-3 henry-stickmin-stealing-the-diamond knife-ninja`,
  'physics': `
    100-balls angry-birds bridge-designer draw-the-bridge cut-the-rope eggy-car eggy-car-2 happy-glass
    happy-wheels house-of-hazards jenga learn-to-fly kick-the-buddy melon-sandbox moto-x3m qwop
    rooftop-snipers soccer-physics volley-random boxing-random stickman-hook short-life climb-over-it
    cannon-shot raft-wars-1 raft-wars-2 red-ball-3 red-ball-4 red-ball-forever-2 stickman-boost
    getaway-shootout space-cadet-pinball flip-knife crazy-cattle-3d sticky-road extreme-bikers mr-bullet
    apple-shooter hero-rescue`,
  'launch': `
    learn-to-fly into-space into-space-2 jetpack-adventure dig-to-china miami-shark moby-dick moby-dick-2
    effing-worms zombie-derby zombie-derby-2 duck-life-1 duck-life-2 duck-life-3 duck-life-4
    duck-life-treasure-hunt extreme-pamplona generic-fishing-game grow-tower road-fury cannon-shot`,
  'rampage': `
    miami-shark moby-dick moby-dick-2 effing-worms hole-io crazy-cattle-3d whack-your-boss whack-your-ex
    kick-the-buddy insectonator-zombie-mode smashy-road extreme-pamplona`,
  'reflex': `
    100-balls apple-shooter brick-breaker-game color-shoot color-tunnel crossy-road cross-that-road
    flappy-bird flip-knife fruit-ninja google-snake helix-jump iron-snout jelly-shift knife-hit knife-ninja
    magic-tiles rolling-sky slope slope-2 slope-run spacebar-clicker pac-man pacman-advanced pac-xon-deluxe
    snake-io fat-ninja space-cadet-pinball flippy-race stickman-hook 3d-air-hockey piñata-master
    must-pop-words doodle-jumping-christmas`,
  'retro': `
    pac-man pacman-advanced donkey-kong sonic-the-hedgehog super-mario-64 super-mario-bros-63 pokemon-emerald
    pokemon-fire-red doom doom-2 quake wolfenstein half-life-1 tomb-raider crash-bandicoot street-fighter
    dragon-ball-z kirby-bomberman dune-2 monkey-island number-munchers the-oregon-trail nascar fifa-07
    space-cadet-pinball brick-breaker-game grand-theft-auto-advance google-snake`,
  'rhythm': `
    friday-night-funkin magic-tiles geometry-dash geometry-dash-lite geometry-dash-wave
    the-beatles-adventures-in-pepperland in-drmzzz rolling-sky`,
  'stickman': `
    stickman-army-warriors stickman-boost stickman-boxing stickman-hook stick-figure-badminton
    supreme-dueslist-stickman henry-stickmin-breaking-the-bank henry-stickmin-escaping-the-prison
    henry-stickmin-fleeing-the-complex henry-stickmin-infiltrating-the-airship
    henry-stickmin-stealing-the-diamond vex vex-7 tactical-assassin-1 tactical-assassin-3`,
  'funny': `
    whack-your-boss whack-your-ex find-the-daniel daniel-clicker the-impossible-quiz there-is-no-game
    we-become-what-we-behold press-the-button qwop house-of-hazards baldis-basics happy-wheels sticky-road
    crazy-cattle-3d cat-mario eggman-game hello-guy miami-shark henry-stickmin-breaking-the-bank
    henry-stickmin-escaping-the-prison henry-stickmin-fleeing-the-complex
    henry-stickmin-infiltrating-the-airship henry-stickmin-stealing-the-diamond silly-sausage i-have-1-day
    devilish-hairdresser soccer-physics kick-the-buddy bitlife tag`,
  'pets': `
    duck-life-1 duck-life-2 duck-life-3 duck-life-4 duck-life-treasure-hunt dynamons-world pokemon-emerald
    pokemon-fire-red monster-arena evoworld-io`,
  'ninja': `
    final-ninja final-ninja-0 fat-ninja getaway-ninja ninja-painter ninja-run knife-ninja dead-samurai
    dead-samurai-2 sinjid-shadow-of-the-warrior fruit-ninja iron-snout`,
  'tanks': `
    awesome-tanks-2 tank-mayhem tank-trouble tank-wars tanks-io battle-ship awesome-pirates raft-wars-1
    raft-wars-2`,
  'art': `
    color-pixel-art draw-in house-painter ninja-painter bloom factory-balls santa-tracker`,
};
