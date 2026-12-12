import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createBesideHistory, type Seen } from "./beside-history";
import { fitCamera } from "./fit-camera";

const PANEL = VISUALS.history.width;

/** A camera on the home in a window this big, as on the page. */
function cameraFor(width: number, height: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(VISUALS.camera.fov, 1, VISUALS.camera.near, VISUALS.camera.far);
  camera.position.set(...VISUALS.camera.position);
  camera.lookAt(new Vector3(...VISUALS.camera.target));
  fitCamera(camera, width, height, VISUALS);
  return camera;
}

/** Where a spot in the home is on the page, in pixels. */
function onPage({ camera, window }: Seen, spot: Vector3): readonly [number, number] {
  camera.updateMatrixWorld();
  const { x, y } = spot.clone().project(camera);
  return [((x + 1) / 2) * window.width, ((1 - y) / 2) * window.height];
}

describe("what's to be seen beside the open history", () => {
  const window = { width: 1440, height: 810 };

  it("is all of the window while it's closed", () => {
    const camera = cameraFor(1440, 810);
    expect(createBesideHistory()(camera, window, 0)).toEqual({ camera, window });
  });

  it("is the part left of it, with everything where it was", () => {
    const camera = cameraFor(1440, 810);
    const seen = createBesideHistory()(camera, window, PANEL);
    expect(seen.window).toEqual({ width: 1440 - PANEL, height: 810 });
    for (const spot of [new Vector3(0, 1, 0), new Vector3(3, 0.5, 2), new Vector3(-4, 2, -3)]) {
      const [x, y] = onPage({ camera, window }, spot);
      const [besideX, besideY] = onPage(seen, spot);
      expect(besideX).toBeCloseTo(x, 3);
      expect(besideY).toBeCloseTo(y, 3);
    }
  });

  it("is all of it on a phone, where the panel covers nearly everything", () => {
    const camera = cameraFor(390, 844);
    const phone = { width: 390, height: 844 };
    expect(createBesideHistory()(camera, phone, PANEL)).toEqual({ camera, window: phone });
  });
});
