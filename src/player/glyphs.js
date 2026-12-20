// Filled versions of the game bar's icons, drawn with <Glyph> (src/components/ui.jsx)
// from Hugeicons' free outlines, the same way as the sidebar's selected tabs.
//
// When an icon is filled, like the sidebar:
// - Play and pause are always solid, the way every player draws them (and like
//   the Resume button on the paused screen). So is the speaker of mute: its body
//   is solid, its sound waves (or the cross, when muted) stay lines.
// - A button that's on shows its icon filled: a menu that's open (Saves,
//   Controls, Info), or the screen filter while it's on. Off, it's the outline.
// - Buttons that only do something once (full screen, the … menu) stay outlines.
//
// Solid shapes are filled to the outline's centre line, not out to its outer
// edge (w: 0): filled out to the edge, small shapes like the speaker and the
// pause bars come out bigger and heavier than the outlines beside them.
// Otherwise each is the outline's own shape, only tweaked where filling it
// closed a gap or thickened a line.
import {
  FloppyDiskIcon, GamepadDirectionalIcon, PlayIcon, Tv01Icon,
  VolumeHighIcon, VolumeMute02Icon,
} from '@hugeicons/core-free-icons';

const solid = ([tag, a]) => [tag, { ...a, w: 0 }];
const line = (w) => ([tag, a]) => [tag, { ...a, w }];
const WAVE = 1.6;   // the speaker's waves and cross: a touch lighter than the outlines' 1.8, so the solid body doesn't make the icon read bold

// pause: two slim bars with a clear gap
export const PauseSolid = {
  solid: [
    ['rect', { x: '5.6', y: '4.25', width: '4.4', height: '15.5', rx: '1.5', w: 0 }],
    ['rect', { x: '14', y: '4.25', width: '4.4', height: '15.5', rx: '1.5', w: 0 }],
  ],
};
export const PlaySolid = { solid: [solid(PlayIcon[0])] };

export const VolumeSolid = { solid: [solid(VolumeHighIcon[0])], line: [VolumeHighIcon[1], VolumeHighIcon[2]].map(line(WAVE)) };
export const MutedSolid = { solid: [solid(VolumeMute02Icon[0])], line: [line(WAVE)(VolumeMute02Icon[1])] };

// Saves: the disk solid, with its shutter cut out (a wall of the disk stays under
// it, as thick as the outline's line) and its label line
export const FloppySolid = {
  solid: [solid(FloppyDiskIcon[2])],
  cut: [
    ['path', { fill: true, d: 'M9 20.2V17.8Q9 16 10.8 16H13.2Q15 16 15 17.8V20.2Z' }],
    ['path', { d: 'M10 7H14', w: 1.6 }],
  ],
};
// Controls: the four arrows of the d-pad, solid
export const DpadSolid = { solid: GamepadDirectionalIcon.map(solid) };
// Screen filter: the set solid, its aerial a line
export const TvSolid = { solid: [solid(Tv01Icon[0])], line: [Tv01Icon[1]] };
// Info: the circle solid, the i cut out of it
export const InfoSolid = {
  solid: [['circle', { cx: '12', cy: '12', r: '10.2', w: 0 }]],
  cut: [
    ['path', { d: 'M12 16.4V11.4', w: 2 }],
    ['circle', { fill: true, cx: '12', cy: '7.9', r: '1.25' }],
  ],
};
