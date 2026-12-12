// Clicking a character opens their history. A press and release with hardly
// any movement in between is a click; anything more is a drag that turns the
// camera, and is left alone. A click is cast as a ray from the camera through
// the pointer into the scene; the nearest character it hits is the one picked.
// The cloud Mando is in while he's out is behind all of that, so it's asked
// last, and only where nothing of the home is in front of it.

import { Raycaster, Vector2, type Camera, type Object3D } from "three";
import type { Visuals } from "../config/visuals";
import type { Cloud } from "../scene/cloud";

type Who = "mando" | "kimi";

/** True if the object and everything it hangs from is showing (Mando is hidden while he's away). */
function showing(object: Object3D): boolean {
  for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

/**
 * Who is under a point on screen, given in WebGL's -1…1 coordinates (x
 * right, y up), or null for no one.
 */
export function pickAt(point: Vector2, camera: Camera, characters: Readonly<Record<Who, Object3D>>): Who | null {
  const ray = new Raycaster();
  ray.setFromCamera(point, camera);
  let nearest: { who: Who; distance: number } | null = null;
  for (const who of ["mando", "kimi"] as const) {
    const root = characters[who];
    if (!showing(root)) continue;
    // Not what's hidden, like a thing he could be holding: that may be anywhere.
    const hit = ray.intersectObject(root, true).find(({ object }) => showing(object));
    if (hit && (!nearest || hit.distance < nearest.distance)) nearest = { who, distance: hit.distance };
  }
  return nearest?.who ?? null;
}

/** True if a press and release are close enough, in place and time, to be a click. */
export function isClick(moved: number, seconds: number, visuals: Visuals): boolean {
  return moved <= visuals.pick.clickPixels && seconds <= visuals.pick.clickSeconds;
}

/**
 * Listens for clicks on `canvas` and calls `onPick` with the character
 * clicked. Over a character the pointer shows there's something to click.
 * `cloud` is the one Mando is in while he's out, and `home` what may be in
 * front of it.
 */
export function listenForPicks(
  canvas: HTMLElement,
  camera: Camera,
  characters: Readonly<Record<Who, Object3D>>,
  visuals: Visuals,
  onPick: (who: Who) => void,
  cloud?: Pick<Cloud, "shows">,
  home?: Object3D,
): void {
  /** Who is under the pointer. */
  function under(event: PointerEvent): Who | null {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = -((event.clientY - box.top) / box.height) * 2 + 1;
    const point = new Vector2(x, y);
    const who = pickAt(point, camera, characters);
    if (who !== null || !cloud?.shows(event.clientX - box.left, event.clientY - box.top, box.width, box.height)) return who;
    const ray = new Raycaster();
    ray.setFromCamera(point, camera);
    return home && ray.intersectObject(home, true).some(({ object }) => showing(object)) ? null : "mando";
  }

  let press: { x: number; y: number; time: number } | null = null;
  canvas.addEventListener("pointerdown", (event) => {
    // Only the main button, and the first finger: a right-drag pans the camera, a second finger pinches.
    if (event.button !== 0 || !event.isPrimary) return;
    press = { x: event.clientX, y: event.clientY, time: event.timeStamp };
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!press || !event.isPrimary) return;
    const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
    const seconds = (event.timeStamp - press.time) / 1000;
    press = null;
    if (!isClick(moved, seconds, visuals)) return;
    const who = under(event);
    if (who) onPick(who);
  });
  canvas.addEventListener("pointermove", (event) => {
    // With a button down the camera is being turned.
    canvas.style.cursor = event.buttons === 0 && under(event) ? "pointer" : "";
  });
}
