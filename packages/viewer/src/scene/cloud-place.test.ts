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

/** The corners of the window with his needs, and with his followers, coins and rent when they're big numbers, in CSS pixels, as measured on the page. */
const corners = (width: number, height: number) =>
  width < 704 || height < 416 ? { needs: { width: 160, foot: 77 }, counts: { width: 197, foot: 133 } } : { needs: { width: 293, foot: 98 }, counts: { width: 243, foot: 130 } };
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
    const { needs, counts } = corners(width, height);
    // The pizza at the top of its toss and his cap, then down to his chest, as wide as he reaches with both arms; and the boxes.
    for (const [up, rights] of [[0.24, [-0.28, -0.18]], [0.19, [0, 0.1, 0.2]], [0.1, [-0.2, 0, 0.1, 0.2]], [0, [-0.2, 0, 0.22]], [-0.07, [-0.2, 0, 0.18, 0.37]]] as const) {
      for (const right of rights) {
        const [x, y] = [place.x + right * place.width, place.y - up * place.width];
        const at = `${right}, ${up} at ${x.toFixed()}, ${y.toFixed()}`;
        expect(inHome(x, y), `${at}: behind the home`).toBe(false);
        expect(x < needs.width && y < needs.foot, `${at}: under his needs`).toBe(false);
        expect(x > width - counts.width && y < counts.foot, `${at}: under his coins and rent`).toBe(false);
        expect(y, at).toBeGreaterThan(0);
      }
    }
    // And none of the cloud itself is under the coins and rent: neither its own puffs nor the supermarket's, up the sides of its shelves.
    const { puffs, middle, width: wide, scenes } = VISUALS.cloud;
    const rim = scenes.groceryRun!.things.rim!.flatMap((part) => (part.shape === "sphere" ? [[part.at[0] - middle[0], part.at[1] - middle[1], part.at[2], part.radius] as const] : []));
    expect(rim.length).toBeGreaterThan(5);
    for (const [x, y, , radius] of [...puffs, ...rim]) {
      const [atX, atY, size] = [place.x + (x / wide) * place.width, place.y - (y / wide) * place.width, (radius / wide) * place.width];
      const gap = Math.hypot(Math.max(0, width - counts.width - atX), Math.max(0, atY - counts.foot));
      expect(gap, `the puff at ${x}, ${y}`).toBeGreaterThan(size);
    }
    expect(inHome(place.x, place.y + 0.36 * place.width)).toBe(true);
    // No more of it is cut off by the window's edge than an end.
    expect(place.x + 0.5 * place.width).toBeLessThan(width);
    expect(place.x - 0.5 * place.width).toBeGreaterThan(0);
  });

  it("is as big as the sky lets it be", () => {
    expect(cloudPlace(1440, 810, VISUALS).width).toBeGreaterThan(0.36 * 810);
    expect(cloudPlace(390, 844, VISUALS).width).toBeGreaterThan(0.55 * 390);
    // Nor does it jump about as a window is made a little bigger, once the corners have their full size.
    for (let width = 710; width < 1500; width += 10) {
      const [one, next] = [cloudPlace(width, 800, VISUALS), cloudPlace(width + 10, 800, VISUALS)];
      expect(Math.abs(next.width - one.width), `${width}`).toBeLessThan(25);
    }
  });
});
