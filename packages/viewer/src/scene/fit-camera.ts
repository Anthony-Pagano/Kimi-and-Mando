// Shapes the camera's picture to the window. three.js measures how much the
// camera sees from top to bottom, so a narrow window would cut the home off
// at both sides. Below a certain shape it sees more from top to bottom
// instead, which keeps the same width of home in view (only smaller).

import { MathUtils, type PerspectiveCamera } from "three";
import type { Visuals } from "../config/visuals";

export function fitCamera(camera: PerspectiveCamera, width: number, height: number, visuals: Visuals): void {
  const { fov, narrowestShape } = visuals.camera;
  camera.aspect = width / height;
  // Half the view's height at a distance of 1, grown by as much as the window is too narrow.
  const half = Math.tan(MathUtils.degToRad(fov) / 2) * Math.max(1, narrowestShape / camera.aspect);
  camera.fov = MathUtils.radToDeg(2 * Math.atan(half));
  camera.updateProjectionMatrix();
}
