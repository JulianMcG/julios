// Filled versions of the game bar's icons, drawn with <Glyph> (src/components/ui.jsx)
// from Hugeicons' free outlines, the same way as the sidebar's selected tabs.
//
// Only an icon that shows a state is filled, like the sidebar's selected tab:
// - Play and pause are always solid, the way every player draws them (and like
//   the Resume button on the paused screen). So is mute's speaker, sound on or
//   muted; its waves (or the cross, when muted) stay lines.
// - The screen filter fills only while it's on. Off, it's the outline.
// - Buttons that only do something, or open a menu (Info, Saves, Controls, full
//   screen, the … menu), stay outlines.
//
// Solid shapes are filled to the outline's centre line, not out to its outer
// edge (w: 0): filled out to the edge, small shapes like the speaker and the
// pause bars come out bigger and heavier than the outlines beside them.
// Otherwise each is the outline's own shape, only tweaked where filling it
// closed a gap or thickened a line.
import { PlayIcon, Tv01Icon, VolumeHighIcon, VolumeMute02Icon } from '@hugeicons/core-free-icons';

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

// Screen filter: the set solid, its aerial a line
export const TvSolid = { solid: [solid(Tv01Icon[0])], line: [Tv01Icon[1]] };
