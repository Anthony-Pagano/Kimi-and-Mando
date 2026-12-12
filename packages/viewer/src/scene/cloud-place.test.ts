// Where the cloud goes in windows of every shape. What it looks like there is
// judged by eye; this keeps it off what it may not cover.

import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { cloudPlace } from "./cloud";
import { createStage } from "./create-stage";
import { fitCamera } from "./fit-camera";

/** The top right corner of the window with his followers and coins in it, and the rows along the top on a phone, in CSS pixels. */
const COUNTS = { width: 192, foot: 56 };

/** Whether a ball of the cloud, or the wall between them, is over this point of the window. */
function covers(width: number, height: number, x: number, y: number): boolean {
  const { width: wide, puffs, wall } = VISUALS.cloud;
  const place = cloudPlace(width, height, VISUALS);
  const scale = place.width / wide;
  const [right, up] = [(x - place.x) / scale, (place.y - y) / scale];
  return Math.hypot(right / wall.half[0], (up - wall.up) / wall.half[1]) < 1 || puffs.some(([px, py, , radius]) => Math.hypot(px - right, py - up) < radius);
}

/** Points all over the neon sign, as they are in a window this big. */
function signIn(width: number, height: number): { readonly x: number; readonly y: number }[] {
  const { camera, cameraTarget } = createStage(VISUALS);
  fitCamera(camera, width, height, VISUALS);
  camera.lookAt(cameraTarget);
  camera.updateMatrixWorld(true);
  const { size, up, lettersOut } = VISUALS.neonSign;
  const [x, z] = VISUALS.apartment.furniture.find(({ name }) => name === "neonSign")!.at;
  const shares = Array.from({ length: 41 }, (_, index) => index / 40 - 1 / 2);
  return shares.flatMap((across) =>
    [-1 / 2, -1 / 4, 0, 1 / 4, 1 / 2].map((high) => {
      const point = new Vector3(x + across * size[0], VISUALS.apartment.floorThickness + up + high * size[1], z + lettersOut).project(camera);
      return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
    }),
  );
}

describe("the cloud's place in the window", () => {
  const windows = [
    [1440, 810], [1920, 1080], [2560, 1300], [1280, 720], [1366, 650], [1180, 820], [1024, 768], [900, 900], [768, 1024], [820, 1180], [390, 844], [360, 740],
    // Phones on their side, and other low ones.
    [932, 430], [844, 390], [740, 360], [667, 375], [600, 500],
  ] as const;

  it.each(windows)("is all inside a window of %i by %i, and clear of his followers and coins", (width, height) => {
    const place = cloudPlace(width, height, VISUALS);
    expect(place.x - place.width / 2).toBeGreaterThanOrEqual(0);
    expect(place.x + place.width / 2).toBeLessThanOrEqual(width);
    for (let x = width - COUNTS.width; x < width; x += 8) expect(covers(width, height, x, COUNTS.foot), `at ${x}`).toBe(false);
    expect(covers(width, height, place.x, 4)).toBe(false);
  });

  it.each(windows)("is clear of the neon sign in a window of %i by %i", (width, height) => {
    expect(signIn(width, height).filter(({ x, y }) => covers(width, height, x, y))).toEqual([]);
  });

  it("isn't much bigger beside the home in a window that's only a little taller", () => {
    // A phone has the sky for a big one. Here it would be over the kitchen.
    const home = 1024 / VISUALS.camera.narrowestShape;
    expect(cloudPlace(1024, 768, VISUALS).width).toBeLessThan(0.4 * home);
    expect(cloudPlace(390, 844, VISUALS).width).toBeGreaterThan(0.6 * 390);
  });
});
