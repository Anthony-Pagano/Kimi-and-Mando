import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createOrbit } from "./orbit";

// Orbit controls can be made without a browser when no element is given;
// they just don't listen to a mouse. That's enough to check their settings.
describe("createOrbit", () => {
  const camera = new PerspectiveCamera();
  camera.position.set(...VISUALS.camera.position);
  const target = new Vector3(...VISUALS.camera.target);
  const controls = createOrbit(camera, target, VISUALS);

  it("orbits around the config target", () => {
    controls.target.toArray().forEach((value, axis) => expect(value).toBeCloseTo(VISUALS.camera.target[axis]!));
  });

  it("applies the config's zoom and tilt limits and glide", () => {
    expect(controls.minDistance).toBe(VISUALS.orbit.minDistance);
    expect(controls.maxDistance).toBe(VISUALS.orbit.maxDistance);
    expect(controls.maxPolarAngle).toBe(VISUALS.orbit.maxPolarAngle);
    expect(controls.enableDamping).toBe(true);
    expect(controls.dampingFactor).toBe(VISUALS.orbit.dampingFactor);
  });

  it("pans along the floor, so the camera can't be dragged under it", () => {
    // Screen-space panning would move the target up and down with the mouse,
    // letting it sink below the floor and the camera follow it there.
    expect(controls.screenSpacePanning).toBe(false);
  });
});
