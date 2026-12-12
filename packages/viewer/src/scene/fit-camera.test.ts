import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createStage } from "./create-stage";
import { fitCamera } from "./fit-camera";

/** How far across the picture the farthest corner of the home is: 1 is its edge. */
function widestCorner(camera: PerspectiveCamera): number {
  camera.updateMatrixWorld();
  const rooms = Object.values(VISUALS.apartment.rooms);
  const xs = rooms.flatMap(({ x }) => [...x]);
  const zs = rooms.flatMap(({ z }) => [...z]);
  const corners = [Math.min(...xs), Math.max(...xs)].flatMap((x) => [Math.min(...zs), Math.max(...zs)].map((z) => new Vector3(x, 0, z)));
  return Math.max(...corners.map((corner) => Math.abs(corner.project(camera).x)));
}

describe("fitting the camera to the window", () => {
  it("keeps the whole home in view however narrow the window is", () => {
    for (const [width, height] of [[1920, 1080], [1366, 768], [1024, 768], [1024, 1366], [600, 900], [390, 844]] as const) {
      const { camera } = createStage(VISUALS);
      fitCamera(camera, width, height, VISUALS);
      expect(camera.aspect).toBeCloseTo(width / height);
      expect(widestCorner(camera), `${width}x${height}`).toBeLessThan(1);
    }
  });

  it("leaves the picture as it is in a wide window, and goes back to it", () => {
    const { camera } = createStage(VISUALS);
    fitCamera(camera, 600, 900, VISUALS);
    expect(camera.fov).toBeGreaterThan(VISUALS.camera.fov);
    fitCamera(camera, 1920, 1080, VISUALS);
    expect(camera.fov).toBeCloseTo(VISUALS.camera.fov);
  });

  it("leaves some sky over the home in a wide window, and doesn't lower it in a tall one", () => {
    const middle = (width: number, height: number): number => {
      const { camera } = createStage(VISUALS);
      fitCamera(camera, width, height, VISUALS);
      camera.updateMatrixWorld();
      return new Vector3(...VISUALS.camera.target).project(camera).y;
    };
    expect(middle(1440, 810)).toBeCloseTo(-2 * VISUALS.camera.lower);
    expect(middle(390, 844)).toBeCloseTo(0);
  });
});
