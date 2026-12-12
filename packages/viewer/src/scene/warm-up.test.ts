import { PerspectiveCamera, PointLight, Scene, Vector4 } from "three";
import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { createDirector } from "../characters/director";
import { VISUALS } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "./apartment";
import { createReactions } from "./reactions";
import { warmUp } from "./warm-up";

const HOUR = 3_600_000;

describe("warming up the graphics card", () => {
  it("draws a dot with every number of lights that can be on together, then leaves everything as it was", () => {
    const apartment = createApartment(VISUALS);
    createReactions(apartment, VISUALS); // puts them all out
    const lights = Object.values(apartment.lights);
    const inConfig = VISUALS.apartment.furniture.flatMap(({ pieces }) => pieces ?? []).filter((piece) => piece.light);
    expect(lights).toHaveLength(inConfig.length);
    lights[0]!.visible = true;

    const scene = new Scene();
    scene.add(apartment.group);
    const counted = (): number => {
      let count = 0;
      scene.traverseVisible((each) => (count += each instanceof PointLight ? 1 : 0));
      return count;
    };
    const [compiled, drawn]: number[][] = [[], []];
    /** The picture's size, and whether shadows were redrawn, at each drawing. */
    const sizes: number[] = [];
    const shadows: boolean[] = [];
    let viewport = new Vector4(0, 0, 1920, 1080);
    const renderer = {
      shadowMap: { autoUpdate: true },
      compile: () => compiled!.push(counted()),
      render: () => {
        drawn!.push(counted());
        sizes.push(viewport.z * viewport.w);
        shadows.push(renderer.shadowMap.autoUpdate);
      },
      getViewport: (into: Vector4) => into.copy(viewport),
      setViewport: (x: number | Vector4, y?: number, width?: number, height?: number) => {
        viewport = typeof x === "number" ? new Vector4(x, y, width, height) : x.clone();
      },
    };
    warmUp(renderer as never, scene, new PerspectiveCamera(), apartment, VISUALS);
    const every = Array.from({ length: VISUALS.mostLightsOn + 1 }, (_, count) => count);
    expect(VISUALS.mostLightsOn).toBeLessThanOrEqual(lights.length);
    // One dot each, and the shadows only once: they don't change with these lights.
    expect(sizes).toEqual(every.map(() => 1));
    expect(shadows).toEqual(every.map((_, index) => index === 0));
    expect(viewport.toArray()).toEqual([0, 0, 1920, 1080]);
    expect(renderer.shadowMap.autoUpdate).toBe(true);
    expect([...compiled!].sort()).toEqual(every);
    expect([...drawn!].sort()).toEqual(every);
    expect(lights.map((light) => light.visible)).toEqual(lights.map((_, index) => index === 0));
  });

  it("gets ready for as many lights as are ever on together: after dark, whatever the two of them do", () => {
    const apartment = createApartment(VISUALS);
    const lights = Object.values(apartment.lights);
    const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
    const time = Date.parse("2026-12-09T22:00:00+11:00");
    const hers = [null, "prepMeal", "setUpCamera"] as const;
    const his = [["livingArea", "watchTv"], ["kitchen", "cookMeal"], ["kitchen", "eatFromFridge"], ["bedroom", "lateNightGrind"], ["bedroom", "filmContent"]] as const;
    // Without the scenes of his cloud: he's home, and building them takes longer than all the rest of a page.
    const atHome = { ...VISUALS, cloud: { ...VISUALS.cloud, scenes: {} } };
    let most = 0;
    for (const [location, action] of his) {
      for (const kimi of hers) {
        const director = createDirector(apartment, atHome);
        const during = { startedAt: time - HOUR, endsAt: time + HOUR };
        const state: WorldState = {
          ...morning,
          time,
          help: { ...morning.help, cameraSetUp: true },
          mando: { ...morning.mando, location, activity: { action, ...during } },
          kimi: { ...morning.kimi, activity: kimi && { action: kimi, ...during, words: "" } },
        };
        // What she does with the fridge comes and goes through her action.
        for (const share of [0, 0.5, 0.9]) {
          director.apply({ state: { ...state, time: time + (share * 2 - 1) * HOUR * 0.9 }, log: [] });
          for (let frame = 0; frame < 60; frame++) {
            director.tick(1 / 20);
            most = Math.max(most, lights.filter((light) => light.visible).length);
          }
        }
      }
    }
    expect(VISUALS.mostLightsOn).toBe(most);
  });
});
