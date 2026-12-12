// One shot, ready to film: what packages/video hands to the viewer's film page
// (packages/viewer/film.html). Everything about timing is already worked out;
// the page only draws the frames it's asked for.

import type { Shot } from "./shot-list";
import type { EpochMs } from "./world";

/** Words on screen for part of a shot. Times are seconds from the shot's start. */
export interface Caption {
  readonly from: number;
  readonly to: number;
  readonly text: string;
}

export interface FilmJob {
  readonly shot: Shot;
  /** The video's title, while it still shows: until this many seconds into the shot. */
  readonly title: { readonly text: string; readonly until: number } | null;
  /** The apartment as it was when he filmed: the time of day, and how messy. */
  readonly time: EpochMs;
  readonly mess: number;
  readonly frames: number;
  readonly fps: number;
  readonly width: number;
  readonly height: number;
  /** How fast he moves, against how he moves in the apartment. */
  readonly pace: number;
  /** How far his mouth is open in each frame: 0 (shut) to 1. */
  readonly mouth: readonly number[];
  readonly captions: readonly Caption[];
}
