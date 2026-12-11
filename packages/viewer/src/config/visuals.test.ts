import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "./visuals";

// The config's numbers are free to tune, but some combinations would break
// the view. These checks catch them as soon as a number changes.
describe("VISUALS", () => {
  const { camera, orbit } = VISUALS;

  it("never lets the orbit dip under the floor", () => {
    // 90° from straight up is level with the floor; past that is underneath.
    expect(orbit.maxPolarAngle).toBeLessThan(Math.PI / 2);
  });

  it("keeps the zoom range the right way round", () => {
    expect(orbit.minDistance).toBeLessThan(orbit.maxDistance);
  });

  it("starts the camera inside the orbit limits", () => {
    const offset = new Vector3(...camera.position).sub(new Vector3(...camera.target));
    const distance = offset.length();
    expect(distance).toBeGreaterThanOrEqual(orbit.minDistance);
    expect(distance).toBeLessThanOrEqual(orbit.maxDistance);
    // Angle down from straight up, as the orbit controls measure it.
    const polar = Math.acos(offset.y / distance);
    expect(polar).toBeLessThanOrEqual(orbit.maxPolarAngle);
  });

  it("fits the whole zoom range between the camera's near and far limits", () => {
    expect(camera.near).toBeLessThan(orbit.minDistance);
    expect(camera.far).toBeGreaterThan(orbit.maxDistance + VISUALS.floor.size);
  });
});
