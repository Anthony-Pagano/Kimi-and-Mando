import { SHOT_POSES } from "@kimi-mando/shared";
import type { Object3D } from "three";
import { describe, expect, test } from "vitest";
import { VISUALS } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { filmVisuals } from "./film-looks";
import { createFilmSet } from "./film-set";
import { filmLog, filmState } from "./film-state";
import { testJob } from "./test-job";

const visuals = filmVisuals(VISUALS);
/** By now, in seconds, he'd have had a gag in the live apartment. */
const LONG_ENOUGH = VISUALS.gags.atHome.first[1] + VISUALS.gags.atHome.gap[1];

function filming(job = testJob()) {
  const apartment = createApartment(visuals);
  const director = createFilmSet(apartment, visuals);
  director.apply({ state: filmState(job, visuals), log: filmLog(job) });
  return { apartment, director };
}

/** Whether it's in the picture: an object shows only if everything it hangs from does. */
const shows = (thing: Object3D | null): boolean => thing === null || (thing.visible && shows(thing.parent));

describe("the set for a shot", () => {
  test("what he films with isn't in the picture, nor the sign that tells viewers what he's doing", () => {
    const { apartment } = filming();
    for (const name of ["camera", "ringLight", "neonSign"]) expect(shows(apartment.furniture[name]!)).toBe(false);
  });

  test("Kimi is never in the picture: only he can see her", () => {
    const { director } = filming();
    for (let seconds = 0; seconds < LONG_ENOUGH; seconds += 0.1) {
      director.tick(0.1);
      expect(shows(director.kimi.root)).toBe(false);
    }
    expect(shows(director.mando.root)).toBe(true);
  });

  test.each(SHOT_POSES)("no little gag breaks into a shot (%s)", (pose) => {
    const { director } = filming(testJob({ pose }));
    for (let seconds = 0; seconds < LONG_ENOUGH; seconds += 0.1) {
      director.tick(0.1);
      expect(director.gag).toBeNull();
    }
  });
});
