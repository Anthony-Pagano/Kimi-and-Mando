// @vitest-environment happy-dom
// Clicking Mando in his cloud does what clicking him at home does.

import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createDirector } from "../characters/director";
import { VISUALS } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { cloudPlace } from "../scene/cloud";
import { studioState } from "../studio/studio-state";
import { listenForPicks } from "./pick";

const [WIDTH, HEIGHT] = [1440, 810];

/** The page with him at this, and what a click somewhere on it opens. */
function page(query: string) {
  const apartment = createApartment(VISUALS);
  apartment.group.updateMatrixWorld(true);
  const director = createDirector(apartment, VISUALS, { random: () => 0.5 });
  director.apply({ state: studioState(new URLSearchParams(query)), log: [], pace: 0 });
  for (let frame = 0; frame < 30; frame++) director.tick(1 / 30);
  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: WIDTH, height: HEIGHT }) as DOMRect;
  const picks: string[] = [];
  const camera = new PerspectiveCamera(40, WIDTH / HEIGHT, 0.1, 50);
  listenForPicks(canvas, camera, { mando: director.mando.root, kimi: director.kimi.root }, VISUALS, (who) => picks.push(who), director.cloud, apartment.group);
  const click = (x: number, y: number): string[] => {
    picks.length = 0;
    for (const type of ["pointerdown", "pointerup"]) canvas.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, isPrimary: true }));
    return [...picks];
  };
  return { director, camera, click };
}
/** Where a point of the cloud is in the window: so many of its widths right of its middle, and over it. */
function inCloud(right: number, up: number): [number, number] {
  const { x, y, width } = cloudPlace(WIDTH, HEIGHT, VISUALS);
  return [x + right * width, y - up * width];
}

describe("clicking the cloud he's in", () => {
  const [chest, puff] = [inCloud(0, -0.03), inCloud(-0.3, 0.22)];

  it("opens his history if it's him, hers if Kimi is in front of him, and nothing if it's only the cloud", () => {
    const { director, camera, click } = page("mando=workShift");
    // Straight up from over the home, the camera sees nothing but the sky.
    camera.position.set(0, 30, 0);
    camera.lookAt(0, 60, 1);
    camera.updateMatrixWorld(true);
    expect(click(...chest)).toEqual(["mando"]);
    expect(click(...puff)).toEqual([]);
    expect(click(400, 700)).toEqual([]);
    // Now she's right in front of him.
    camera.position.copy(director.kimi.root.position).add(new Vector3(0, 0.2, 3));
    camera.rotation.set(0, 0, 0);
    camera.updateMatrixWorld(true);
    camera.setViewOffset(WIDTH, HEIGHT, WIDTH / 2 - chest[0], HEIGHT / 2 - chest[1], WIDTH, HEIGHT);
    director.kimi.root.updateMatrixWorld(true);
    expect(click(...chest)).toEqual(["kimi"]);
  });

  it("does nothing where the home is in front of him", () => {
    const { camera, click } = page("mando=workShift");
    camera.position.set(0, 8, 0.1);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    expect(click(...chest)).toEqual([]);
  });

  it("does nothing where he'd be with no cloud there", () => {
    const { camera, click } = page("mando=cookMeal");
    camera.position.set(0, 50, 0);
    camera.lookAt(0, 90, 1);
    camera.updateMatrixWorld(true);
    expect(click(...chest)).toEqual([]);
  });
});
