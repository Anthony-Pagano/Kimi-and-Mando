// Gets the graphics card ready before the first picture. It needs a separate
// little program for each number of lights that are on, and building one the
// first time it's needed freezes the picture for a moment: just as the TV
// comes on, or the laptop opens. So every number there can be is tried once
// while the page loads. Lights are only counted here, never listed, so one
// added to the config is covered too.

import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { Apartment } from "./apartment";

/** Draws the scene once with each number of furniture lights on, from none to all, then puts them back as they were. */
export function warmUp(renderer: Pick<WebGLRenderer, "compile" | "render">, scene: Scene, camera: PerspectiveCamera, apartment: Apartment): void {
  const lights = Object.values(apartment.lights);
  const before = lights.map((light) => light.visible);
  for (let count = 0; count <= lights.length; count++) {
    lights.forEach((light, index) => (light.visible = index < count));
    // `compile` builds the programs for everything, hidden things too; drawing makes sure they're really ready.
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
  }
  lights.forEach((light, index) => (light.visible = before[index]!));
}
