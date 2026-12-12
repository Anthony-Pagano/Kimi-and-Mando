import { SHOT_ANGLES, SHOT_MOVES, SHOT_POSES } from "@kimi-mando/shared";
import { Raycaster, Vector3, type Object3D } from "three";
import { describe, expect, test } from "vitest";
import { createDirector } from "../characters/director";
import { VISUALS } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { filmCamera } from "./film-camera";
import { filmVisuals } from "./film-looks";
import { hideFilmGear } from "./film-gear";
import { filmLog, filmState } from "./film-state";
import { headOf } from "./head";
import { testJob } from "./test-job";

const visuals = filmVisuals(VISUALS);
const head = new Vector3(2, 1.4, 0.3);
const distance = (move: (typeof SHOT_MOVES)[number], share: number): number =>
  filmCamera(testJob({ move }), { position: head, facing: 45 }, share, visuals).position.distanceTo(head);

describe("what the camera does", () => {
  test("still: nothing", () => expect(distance("still", 1)).toBeCloseTo(distance("still", 0)));
  test("slowZoom: comes nearer", () => expect(distance("slowZoom", 1)).toBeLessThan(distance("slowZoom", 0) - 0.1));
  test("pullBack: goes farther off", () => expect(distance("pullBack", 1)).toBeGreaterThan(distance("pullBack", 0) + 0.1));
  test("punchIn: jumps nearer halfway", () => {
    expect(distance("punchIn", 0.49)).toBeCloseTo(distance("punchIn", 0));
    expect(distance("punchIn", 0.51)).toBeLessThan(distance("punchIn", 0) - 0.1);
  });
  test("shake: wobbles, but stays about where it was", () => {
    const at = (share: number) => filmCamera(testJob({ move: "shake" }), { position: head, facing: 45 }, share, visuals).look;
    expect(at(0.3).distanceTo(at(0.33))).toBeGreaterThan(0);
    expect(at(0.3).distanceTo(at(0.33))).toBeLessThan(0.1);
  });
});

/** Whether something shows: it and all it belongs to. */
const shown = (object: Object3D | null): boolean => object === null || (object.visible && shown(object.parent));

describe.each(SHOT_POSES)("%s", (pose) => {
  const apartment = createApartment(visuals);
  hideFilmGear(apartment, visuals);
  const director = createDirector(apartment, visuals, { random: () => 0.5 });
  const job = testJob({ pose });
  director.apply({ state: filmState(job, visuals), log: filmLog(job) });
  for (let step = 0; step < 60; step++) director.tick(1 / 30);
  apartment.group.updateMatrixWorld(true);
  director.group.updateMatrixWorld(true);
  const him = headOf(director.mando, pose, visuals);

  test.each(SHOT_ANGLES)("from %s the camera is inside the home with a clear view of his face", (angle) => {
    for (const move of SHOT_MOVES) {
      for (const share of [0, 1]) {
        const { position } = filmCamera(testJob({ pose, angle, move }), him, share, visuals);
        expect(position.x).toBeGreaterThan(-5.4);
        expect(position.x).toBeLessThan(5.4);
        expect(position.z).toBeGreaterThan(-3.9);
        expect(position.z).toBeLessThan(3.9);
        expect(position.y).toBeGreaterThan(0.25);
        // His whole face, from ear to ear and from brow to chin, as the camera sees it.
        const across = new Vector3().crossVectors(him.position.clone().sub(position), new Vector3(0, 1, 0)).normalize();
        const upwards = new Vector3().crossVectors(across, him.position.clone().sub(position)).normalize();
        for (const [x, y] of [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.18], [0, -0.22]] as const) {
          const point = him.position.clone().addScaledVector(across, x).addScaledVector(upwards, y);
          const way = point.sub(position);
          const ray = new Raycaster(position, way.clone().normalize(), 0.02, way.length() - 0.3);
          const inTheWay = ray.intersectObject(apartment.group, true).filter((hit) => shown(hit.object));
          expect(inTheWay.map((hit) => hit.object.parent?.name)).toEqual([]);
        }
      }
    }
  });
});
