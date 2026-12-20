// Filled versions of the game bar's icons, drawn with <Glyph> (src/components/ui.jsx)
// from Hugeicons' free outlines, the same way as the sidebar's selected tabs.
//
// Only an icon that shows a state is filled, like the sidebar's selected tab:
// - Play and pause are always solid, the way every player draws them (and like
//   the Resume button on the paused screen).
// - Mute fills only while the game is muted, and the screen filter only while
//   it's on. Off, they're outlines.
// - Buttons that only do something, or open a menu (Info, Saves, Controls, full
//   screen, the … menu), stay outlines.
//
// Solid shapes are filled to the outline's centre line, not out to its outer
// edge (w: 0): filled out to the edge, small shapes like the speaker and the
// pause bars come out bigger and heavier than the outlines beside them.
// Otherwise each is the outline's own shape, only tweaked where filling it
// closed a gap or thickened a line.
import { Tv01Icon } from '@hugeicons/core-free-icons';

// (pause, play and mute are animated: see BarIcons.jsx)
// Screen filter, while it's on: the set's outline with its frame thickened
// inward (a second line just inside the first), so the screen reads as framed
// without a solid block on the bar. Its aerial stays a line.
export const TvOn = {
  line: [Tv01Icon[0], ['rect', { x: '3.35', y: '7.35', width: '17.3', height: '13.3', rx: '3.6' }], Tv01Icon[1]],
};
