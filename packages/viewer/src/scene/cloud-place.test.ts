// Where the cloud goes in windows of every shape. What it looks like there is
// judged by eye; this keeps it off what it may not cover.

import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { cloudPlace } from "./cloud";

/** The top right corner of the window with his followers and coins in it, and the rows along the top on a phone, in CSS pixels. */
const COUNTS = { width: 192, foot: 56 };

/** How much of the window is under a ball of the cloud at this point. */
function covers(width: number, height: number, x: number, y: number): boolean {
  const place = cloudPlace(width, height, VISUALS);
  const scale = place.width / VISUALS.cloud.width;
  return VISUALS.cloud.puffs.some(([px, py, , radius]) => Math.hypot(place.x + px * scale - x, place.y - py * scale - y) < radius * scale);
}

describe("the cloud's place in the window", () => {
  const windows = [[1440, 810], [1920, 1080], [2560, 1300], [1280, 720], [1024, 768], [900, 900], [768, 1024], [844, 390], [390, 844], [360, 740]] as const;

  it.each(windows)("is all inside a window of %i by %i, and clear of his followers and coins", (width, height) => {
    const place = cloudPlace(width, height, VISUALS);
    expect(place.x - place.width / 2).toBeGreaterThanOrEqual(0);
    expect(place.x + place.width / 2).toBeLessThanOrEqual(width);
    for (let x = width - COUNTS.width; x < width; x += 8) expect(covers(width, height, x, COUNTS.foot), `at ${x}`).toBe(false);
    expect(covers(width, height, place.x, 4)).toBe(false);
  });

  it("is clear of the neon sign, left of the window", () => {
    // The sign's right end at 1440 by 810, from its top corner down.
    for (const [x, y] of [[1021, 154], [1021, 220], [1000, 150]] as const) expect(covers(1440, 810, x, y), `at ${x}, ${y}`).toBe(false);
  });

  it("isn't much bigger beside the home in a window that's only a little taller", () => {
    // A phone has the sky for a big one. Here it would be over the kitchen.
    const home = 1024 / VISUALS.camera.narrowestShape;
    expect(cloudPlace(1024, 768, VISUALS).width).toBeLessThan(0.4 * home);
    expect(cloudPlace(390, 844, VISUALS).width).toBeGreaterThan(0.6 * 390);
  });
});
