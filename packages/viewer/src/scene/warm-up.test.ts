import { PerspectiveCamera, PointLight, Scene } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createApartment } from "./apartment";
import { createReactions } from "./reactions";
import { warmUp } from "./warm-up";

describe("warming up the graphics card", () => {
  it("draws with every number of lights that can be on, then leaves the lights as they were", () => {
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
    const renderer = { compile: () => compiled!.push(counted()), render: () => drawn!.push(counted()) };
    warmUp(renderer as never, scene, new PerspectiveCamera(), apartment);
    const every = Array.from({ length: lights.length + 1 }, (_, count) => count);
    expect([...compiled!].sort()).toEqual(every);
    expect([...drawn!].sort()).toEqual(every);
    expect(lights.map((light) => light.visible)).toEqual(lights.map((_, index) => index === 0));
  });
});
