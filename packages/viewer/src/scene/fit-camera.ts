// Shapes the camera's picture to the window. three.js measures how much the
// camera sees from top to bottom, so a narrow window would cut the home off
// at both sides. Below a certain shape it sees more from top to bottom
// instead, which keeps the same width of home in view (only smaller). In a
// wide window, where the home fills it from top to bottom, it's a little
// lower than the middle, for some sky over it.

import { MathUtils, type PerspectiveCamera } from "three";
import type { Visuals } from "../config/visuals";

/** How tall the home's picture is in a window this big, and how much lower than the middle, in CSS pixels. */
export function homeIn(width: number, height: number, visuals: Visuals): { readonly height: number; readonly lower: number } {
  const { narrowestShape, lower } = visuals.camera;
  const home = Math.min(height, width / narrowestShape);
  // In a narrower window there's sky over it already.
  return { height: home, lower: Math.max(0, lower * home - (height - home) / 2) };
}

export function fitCamera(camera: PerspectiveCamera, width: number, height: number, visuals: Visuals): void {
  const { fov, narrowestShape } = visuals.camera;
  camera.aspect = width / height;
  // Half the view's height at a distance of 1, grown by as much as the window is too narrow.
  const half = Math.tan(MathUtils.degToRad(fov) / 2) * Math.max(1, narrowestShape / camera.aspect);
  camera.fov = MathUtils.radToDeg(2 * Math.atan(half));
  // The window shows a piece of the picture that starts a bit higher up. This updates the camera too.
  camera.setViewOffset(width, height, 0, -homeIn(width, height, visuals).lower, width, height);
}
