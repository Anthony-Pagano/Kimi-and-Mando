// Gets the graphics card ready before the first picture. It needs a separate
// little program for each number of lights that are on, and building one the
// first time it's needed freezes the picture for a moment: just as the TV
// comes on, or the laptop opens. So every number that can be on together is
// tried once while the page loads. Which lights are on makes no difference,
// only how many. Only a single dot is drawn each time: the programs are the
// same for a whole picture, and a whole picture would take far longer.

import { Vector4, type PerspectiveCamera, type Scene, type WebGLRenderer } from "three";
import type { Visuals } from "../config/visuals";
import type { Apartment } from "./apartment";

/** Draws a dot of the scene with each number of furniture lights on, from none to the most there can be, then puts everything back. */
export function warmUp(
  renderer: Pick<WebGLRenderer, "compile" | "render" | "getViewport" | "setViewport" | "shadowMap">,
  scene: Scene,
  camera: PerspectiveCamera,
  apartment: Apartment,
  visuals: Visuals,
): void {
  const lights = Object.values(apartment.lights);
  const before = lights.map((light) => light.visible);
  const viewport = renderer.getViewport(new Vector4());
  const { autoUpdate } = renderer.shadowMap;
  renderer.setViewport(0, 0, 1, 1);
  for (let count = 0; count <= visuals.mostLightsOn; count++) {
    lights.forEach((light, index) => (light.visible = index < count));
    // `compile` builds the programs for everything, hidden things too; drawing makes sure they're really ready.
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    // Furniture lights cast no shadows, so once is enough for those.
    renderer.shadowMap.autoUpdate = false;
  }
  renderer.shadowMap.autoUpdate = autoUpdate;
  renderer.setViewport(viewport);
  lights.forEach((light, index) => (light.visible = before[index]!));
}
