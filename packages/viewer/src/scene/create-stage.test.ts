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

  it("reaches every corner of the home with the key light's shadows", () => {
    // The shadow map is a picture taken from the light. A point casts and
    // catches shadows only if it lands inside that picture: 0 to 1 across and
    // up. A shadow on the ground lands where what casts it does, so the home's
    // own corners, floor to wall top, cover the ground around it too.
    stage.key.updateMatrixWorld();
    stage.key.target.updateMatrixWorld();
    stage.key.shadow.updateMatrices(stage.key);
    const { walls } = VISUALS.apartment;
    const corners = walls.flatMap(({ from, to, height }) => [from, to].flatMap(([x, z]) => [new Vector3(x, 0, z), new Vector3(x, height, z)]));
    for (const corner of corners) {
      const inShadowMap = corner.applyMatrix4(stage.key.shadow.matrix);
      expect(inShadowMap.x).toBeGreaterThanOrEqual(0);
      expect(inShadowMap.x).toBeLessThanOrEqual(1);
      expect(inShadowMap.y).toBeGreaterThanOrEqual(0);
      expect(inShadowMap.y).toBeLessThanOrEqual(1);
    }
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
