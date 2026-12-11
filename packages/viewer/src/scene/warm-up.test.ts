import { PerspectiveCamera, PointLight, Scene, Vector4 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createApartment } from "./apartment";
import { createReactions } from "./reactions";
import { warmUp } from "./warm-up";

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
});
