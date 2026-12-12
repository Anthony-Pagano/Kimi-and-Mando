// Where the cloud goes in windows of every shape: in the sky behind the home,
// with him clear of the wall in front of it and of what's in the corners.
// What it looks like there is judged by eye.

import { Raycaster, Vector2, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createApartment } from "./apartment";
import { cloudPlace } from "./cloud";
import { createStage } from "./create-stage";
import { fitCamera } from "./fit-camera";

/** The corners of the window with his needs, and with his followers and coins when they're big numbers, in CSS pixels. */
const NEEDS = { width: 296, foot: 90 };
const COUNTS = { width: 236, foot: 54 };
const home: Object3D = createApartment(VISUALS).group;
home.updateMatrixWorld(true);

/** Whether something of the home is at a point of a window this big, as the page starts. */
function homeIn(width: number, height: number): (x: number, y: number) => boolean {
  const { camera, cameraTarget } = createStage(VISUALS);
  fitCamera(camera, width, height, VISUALS);
  camera.lookAt(cameraTarget);
  camera.updateMatrixWorld(true);
  const ray = new Raycaster();
  return (x, y) => {
    ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    return ray.intersectObject(home, true).length > 0;
  };
}

describe("the cloud's place in the window", () => {
  const windows = [
    [1440, 810], [1920, 1080], [2560, 1300], [1280, 720], [1366, 650], [1180, 820], [1024, 768], [900, 900], [768, 1024], [820, 1180], [390, 844], [360, 740],
    // Phones on their side, and other low ones.
    [932, 430], [844, 390], [740, 360], [667, 375], [600, 500],
  ] as const;

  it.each(windows)("has his head and claws over the wall in a window of %i by %i, clear of the corners, and the cloud's foot behind the home", (width, height) => {
    const place = cloudPlace(width, height, VISUALS);
    const inHome = homeIn(width, height);
    // From his cap down to his chest, and as wide as he reaches with both arms.
    for (const up of [0.19, 0.1, 0, -0.07]) {
      for (const right of [-0.2, -0.1, 0, 0.1, 0.18]) {
        const [x, y] = [place.x + right * place.width, place.y - up * place.width];
        const at = `${right}, ${up} at ${x.toFixed()}, ${y.toFixed()}`;
        expect(inHome(x, y), `${at}: behind the home`).toBe(false);
        expect(x < NEEDS.width && y < NEEDS.foot, `${at}: under his needs`).toBe(false);
        expect(x > width - COUNTS.width && y < COUNTS.foot, `${at}: under his followers and coins`).toBe(false);
        expect(y, at).toBeGreaterThan(0);
      }
    }
    expect(inHome(place.x, place.y + 0.36 * place.width)).toBe(true);
    // No more of it is cut off by the window's edge than an end.
    expect(place.x + 0.5 * place.width).toBeLessThan(width);
    expect(place.x - 0.5 * place.width).toBeGreaterThan(0);
  });

  it("is as big as the sky lets it be", () => {
    expect(cloudPlace(1440, 810, VISUALS).width).toBeGreaterThan(0.42 * 810);
    expect(cloudPlace(390, 844, VISUALS).width).toBeGreaterThan(0.55 * 390);
    // Nor does it jump about as a window is made a little bigger.
    for (let width = 700; width < 1500; width += 10) {
      const [one, next] = [cloudPlace(width, 800, VISUALS), cloudPlace(width + 10, 800, VISUALS)];
      expect(Math.abs(next.width - one.width), `${width}`).toBeLessThan(25);
    }
  });
});
