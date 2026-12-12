import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createOrbit, fitOrbit } from "./orbit";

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

  it("never turns round behind the back or the left wall, however far off it is and however hard it's spun", () => {
    const { rooms } = VISUALS.apartment;
    const back = Math.min(...Object.values(rooms).map(({ z }) => z[0]!));
    const left = Math.min(...Object.values(rooms).map(({ x }) => x[0]!));
    for (const far of [VISUALS.orbit.minDistance, 18, VISUALS.orbit.maxDistance]) {
      for (const spin of [-3, -1, 1, 3]) {
        const each = new PerspectiveCamera();
        each.position.copy(new Vector3(...VISUALS.camera.position).sub(target).setLength(far).add(target));
        const spun = createOrbit(each, target, VISUALS);
        each.position.sub(target).applyAxisAngle(new Vector3(0, 1, 0), spin).add(target);
        spun.update();
        expect(each.position.x, `${far} m off, ${spin}`).toBeGreaterThan(left);
        expect(each.position.z, `${far} m off, ${spin}`).toBeGreaterThan(back);
      }
    }
  });

  it("zooms to what's under the fingers, but never so far aside that the home is out of the picture", () => {
    expect(controls.zoomToCursor).toBe(true);
    const each = new PerspectiveCamera();
    each.position.set(...VISUALS.camera.position);
    const slid = createOrbit(each, target, VISUALS);
    slid.target.x += 40;
    each.position.x += 40;
    slid.update();
    expect(slid.target.length()).toBeLessThan(VISUALS.orbit.reach + 0.01);
    // Every room's closer view is within that.
    for (const { target: room } of Object.values(VISUALS.closerView.rooms)) expect(new Vector3(...room).length()).toBeLessThan(VISUALS.orbit.reach);
  });

  it("turns as far for a swipe in a low window as in a wide one, and no faster in a tall one", () => {
    /** How far a drag of so many pixels turns it, as a share of the way round (what the controls do with their speed). */
    const turned = (pixels: number, height: number): number => {
      fitOrbit(controls, height, VISUALS);
      return (pixels / height) * controls.rotateSpeed;
    };
    expect(turned(150, 390)).toBeCloseTo(turned(150, 810));
    expect(turned(150, 1080)).toBeLessThan(turned(150, 810));
  });
});
