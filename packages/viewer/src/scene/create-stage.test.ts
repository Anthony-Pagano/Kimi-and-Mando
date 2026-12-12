import { Color, ShadowMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createStage } from "./create-stage";

// The stage is plain three.js objects, so it can be checked here without a
// browser: only drawing it to the screen (main.ts) needs WebGL.
describe("createStage", () => {
  const stage = createStage(VISUALS);

  it("adds the soft fill light with the config colours and strength", () => {
    const { hemisphere } = VISUALS.lights;
    expect(stage.scene.children).toContain(stage.hemisphere);
    expect(stage.hemisphere.color).toEqual(new Color(hemisphere.sky));
    expect(stage.hemisphere.groundColor).toEqual(new Color(hemisphere.ground));
    expect(stage.hemisphere.intensity).toBe(hemisphere.intensity);
  });

  it("adds the key light where the config puts it, casting blurred shadows", () => {
    const { key } = VISUALS.lights;
    expect(stage.scene.children).toContain(stage.key);
    expect(stage.key.color).toEqual(new Color(key.color));
    expect(stage.key.intensity).toBe(key.intensity);
    expect(stage.key.position.toArray()).toEqual([...key.position]);
    expect(stage.key.castShadow).toBe(true);
    expect(stage.key.shadow.radius).toBe(key.shadowBlur);
    expect(stage.key.shadow.mapSize.toArray()).toEqual([key.shadowMapSize, key.shadowMapSize]);
  });

  it("reaches every corner of the home with the key light's shadows, at every time of day", () => {
    // The shadow map is a picture taken from the light. A point casts and
    // catches shadows only if it lands inside that picture: 0 to 1 across and
    // up, and from near to far. A shadow on the ground lands where what casts
    // it does, so the home's own corners, floor to wall top, cover the ground
    // around it too.
    const { walls } = VISUALS.apartment;
    const [x, z] = VISUALS.characters.walking.outside;
    const corners = [
      ...walls.flatMap(({ from, to, height }) => [from, to].flatMap(([x, z]) => [new Vector3(x, 0, z), new Vector3(x, height, z)])),
      // And him, just outside the front door.
      new Vector3(x, 0, z),
      new Vector3(x, 1.6, z),
    ];
    const { key } = createStage(VISUALS);
    for (const { hour, look } of VISUALS.daylight) {
      key.position.set(...look.from);
      key.updateMatrixWorld();
      key.target.updateMatrixWorld();
      key.shadow.updateMatrices(key);
      for (const corner of corners) {
        for (const at of corner.clone().applyMatrix4(key.shadow.matrix).toArray()) {
          expect(at, `${hour}: ${corner.toArray()}`).toBeGreaterThan(0.01);
          expect(at, `${hour}: ${corner.toArray()}`).toBeLessThan(0.99);
        }
      }
      // The sand the longest shadows fall on is in reach too.
      for (const { from, to, height } of walls) {
        for (const [x, z] of [from, to]) {
          const [towards, up, along] = look.from;
          const ground = new Vector3(x - (towards / up) * height, 0, z - (along / up) * height).applyMatrix4(key.shadow.matrix);
          expect(ground.z, `${hour}`).toBeLessThan(0.99);
        }
      }
    }
  });

  it("has a point look for its shade as far off its surface as the blur reaches, so no surface shades itself", () => {
    const { shadowHalfSize, shadowMapSize, shadowBlur, shadowOff } = VISUALS.lights.key;
    const pixel = (2 * shadowHalfSize) / shadowMapSize;
    expect(shadowOff).toBeGreaterThan(shadowBlur * pixel);
    expect(shadowOff).toBeLessThan(0.06);
    expect(stage.key.shadow.normalBias).toBe(shadowOff);
  });

  it("lays a flat floor that catches shadows", () => {
    expect(stage.scene.children).toContain(stage.floor);
    expect(stage.floor.receiveShadow).toBe(true);
    // Lying flat: the floor's "up" points along +y.
    const up = new Vector3(0, 0, 1).applyQuaternion(stage.floor.quaternion);
    expect(up.y).toBeCloseTo(1);
  });

  it("has room on the floor for the home's shadows at every time of day", () => {
    const edge = VISUALS.floor.size / 2;
    for (const { look } of VISUALS.daylight) {
      const [x, y, z] = look.from;
      for (const { from, to, height } of VISUALS.apartment.walls) {
        // The shadow of the wall's top falls this far from its foot.
        for (const [atX, atZ] of [from, to]) {
          expect(Math.abs(atX - (x / y) * height)).toBeLessThan(edge);
          expect(Math.abs(atZ - (z / y) * height)).toBeLessThan(edge);
        }
      }
    }
  });

  it("draws only the shadows on the floor, and nothing that would hide the beach or his cloud", () => {
    expect(stage.floor.material).toBeInstanceOf(ShadowMaterial);
    expect(stage.floor.material.depthWrite).toBe(false);
    expect(stage.scene.background).toBeNull();
    expect(stage.scene.fog).toBeNull();
  });

  it("points the camera from the config position at the config target", () => {
    const { camera } = VISUALS;
    expect(stage.camera.fov).toBe(camera.fov);
    expect(stage.camera.position.toArray()).toEqual([...camera.position]);
    expect(stage.cameraTarget.toArray()).toEqual([...camera.target]);
    // Looking at the target: the camera's forward direction points at it.
    const forward = new Vector3();
    stage.camera.getWorldDirection(forward);
    const toTarget = stage.cameraTarget.clone().sub(stage.camera.position).normalize();
    expect(forward.dot(toTarget)).toBeCloseTo(1);
  });

  it("builds from any config, not just the default one", () => {
    const other = createStage({ ...VISUALS, floor: { size: 3 } });
    expect(other.floor.geometry.parameters.width).toBe(3);
  });
});
