// The orbit camera: drag to circle around the apartment, scroll to zoom,
// right-drag to slide along the floor. Limits come from VISUALS.orbit.

import type { PerspectiveCamera, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Visuals } from "../config/visuals";

/**
 * Makes orbit controls for `camera`, circling `target`. Pass the canvas as
 * `element` to follow the mouse; leave it out (as tests do) for controls that
 * hold their settings but don't listen to anything.
 */
export function createOrbit(
  camera: PerspectiveCamera,
  target: Vector3,
  visuals: Visuals,
  element?: HTMLElement,
): OrbitControls {
  const controls = new OrbitControls(camera, element);
  controls.target.copy(target);
  // Damping makes the camera glide to a stop instead of halting dead. It
  // needs controls.update() every frame (main.ts does that).
  controls.enableDamping = true;
  controls.dampingFactor = visuals.orbit.dampingFactor;
  controls.minDistance = visuals.orbit.minDistance;
  controls.maxDistance = visuals.orbit.maxDistance;
  controls.maxPolarAngle = visuals.orbit.maxPolarAngle;
  // Pan along the floor, never up or down. Otherwise right-dragging could
  // sink the target below the floor and take the camera under with it.
  controls.screenSpacePanning = false;
  controls.update();
  return controls;
}
