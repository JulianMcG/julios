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
import {
  FloppyDiskIcon, GamepadDirectionalIcon, InformationCircleIcon, PlayIcon, Tv01Icon,
  VolumeHighIcon, VolumeMute02Icon,
} from '@hugeicons/core-free-icons';

// pause: two bars, a little narrower than the outline's so the gap between them
// still reads once they're solid
export const PauseSolid = {
  solid: [
    ['rect', { x: '5.1', y: '4.6', width: '4.2', height: '14.8', rx: '1.4' }],
    ['rect', { x: '14.7', y: '4.6', width: '4.2', height: '14.8', rx: '1.4' }],
  ],
};
export const PlaySolid = { solid: [PlayIcon[0]] };

export const VolumeSolid = { solid: [VolumeHighIcon[0]], line: [VolumeHighIcon[1], VolumeHighIcon[2]] };
export const MutedSolid = { solid: [VolumeMute02Icon[0]], line: [VolumeMute02Icon[1]] };

// Saves: the disk solid, with its shutter cut out (the edge under it stays) and its label line
export const FloppySolid = {
  solid: [FloppyDiskIcon[2]],
  cut: [
    ['path', { fill: true, d: 'M8.9 21.1V17.9Q8.9 15.9 10.9 15.9H13.1Q15.1 15.9 15.1 17.9V21.1Z' }],
    ['path', { d: 'M10 7H14' }],
  ],
};
// Controls: the four arrows of the d-pad, solid
export const DpadSolid = { solid: GamepadDirectionalIcon };
// Screen filter: the set solid, its aerial a line
export const TvSolid = { solid: [Tv01Icon[0]], line: [Tv01Icon[1]] };
// Info: the circle solid, the i cut out of it
export const InfoSolid = {
  solid: [InformationCircleIcon[0]],
  cut: [
    ['path', { d: 'M12 16.2V11.6', w: 2 }],
    ['circle', { fill: true, cx: '12', cy: '8.1', r: '1.25' }],
  ],
};
