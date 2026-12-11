import { Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createStage } from "./create-stage";

// The stage is plain three.js objects, so it can be checked here without a
// browser: only drawing it to the screen (main.ts) needs WebGL.
describe("createStage", () => {
  const stage = createStage(VISUALS);

  it("paints the background in the config colour", () => {
    expect(stage.scene.background).toEqual(new Color(VISUALS.background));
  });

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

  it("covers the whole floor with the key light's shadow area", () => {
    const camera = stage.key.shadow.camera;
    const half = VISUALS.floor.size / 2;
    expect(camera.left).toBeLessThanOrEqual(-half);
    expect(camera.right).toBeGreaterThanOrEqual(half);
    expect(camera.bottom).toBeLessThanOrEqual(-half);
    expect(camera.top).toBeGreaterThanOrEqual(half);
  });

  it("lays a flat floor that catches shadows", () => {
    expect(stage.scene.children).toContain(stage.floor);
    expect(stage.floor.receiveShadow).toBe(true);
    // Lying flat: the floor's "up" points along +y.
    const up = new Vector3(0, 0, 1).applyQuaternion(stage.floor.quaternion);
    expect(up.y).toBeCloseTo(1);
  });

  it("stands the rounded test block on the floor, casting a shadow", () => {
    expect(stage.scene.children).toContain(stage.testBlock);
    expect(stage.testBlock.castShadow).toBe(true);
    expect(stage.testBlock.position.toArray()).toEqual([...VISUALS.testBlock.position]);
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
});
