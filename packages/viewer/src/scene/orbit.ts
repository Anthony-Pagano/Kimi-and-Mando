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
  controls.minAzimuthAngle = visuals.orbit.turns.from;
  controls.maxAzimuthAngle = visuals.orbit.turns.to;
  // Pan along the floor, never up or down. Otherwise right-dragging could
  // sink the target below the floor and take the camera under with it.
  controls.screenSpacePanning = false;
  // Zooming goes to what's between the fingers, or under the mouse.
  controls.zoomToCursor = true;
  controls.maxTargetRadius = visuals.orbit.reach;
  controls.update();
  return controls;
}

/**
 * Fits how fast a drag turns the camera to a window this many pixels tall.
 * The controls turn it all the way round for a drag as long as the window is
 * tall, which is far too fast in a low one.
 */
export function fitOrbit(controls: OrbitControls, height: number, visuals: Visuals): void {
  controls.rotateSpeed = Math.min(1, height / visuals.orbit.steadyUnder);
}
