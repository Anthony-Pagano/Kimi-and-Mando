// How much time one frame adds to the world, in seconds, from the time the
// clock measured since the last frame. Two things can go wrong with that:
//
// - A long pause (a hidden tab) would make the characters jump, so it's capped.
// - The first frame can measure less than zero. The browser stamps a frame with
//   the moment it was due, and loading can hold the page up so long that the
//   clock only starts after that moment. Time running backwards threw Kimi out
//   of the world for good, so it never goes below zero.

import type { Visuals } from "../config/visuals";

export function frameSeconds(measured: number, visuals: Visuals): number {
  return Math.min(Math.max(0, measured), visuals.characters.maxFrameSeconds);
}
