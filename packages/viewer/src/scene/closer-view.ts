// The closer view: a fixed place for the camera in front of each room, near
// enough to see Mando's face. It's only for someone who asks for it
// (ui/closer-button.ts), and on from the start on a phone held upright, where
// the whole home is too small. Then the camera glides there, and to the next
// room once he's there himself. It never follows him about. With him out, it
// shows the whole home, for Kimi has that to herself. The moment someone
// drags or scrolls, the camera is theirs again.

import type { Room } from "@kimi-mando/shared";
import { Vector3, type PerspectiveCamera } from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Visuals } from "../config/visuals";

/** Where Mando is: the room he's in, or out; null before anyone knows. */
export type MandoPlace = Room | "away" | null;

export interface CloserView {
  /** Whether it's on: asked for, and not let go of since. */
  readonly on: boolean;
  /** Turns it on, or off again: the camera glides back to the view the page opened with. */
  toggle(): void;
  /** Calls `watcher` each time it goes on or off. */
  watch(watcher: (on: boolean) => void): void;
  /** Moves the camera on, with the orbit controls (call every frame). */
  update(seconds: number, mandoAt: MandoPlace): void;
}

/** Where the camera stands, and the point it looks at. */
interface View {
  readonly position: Vector3;
  readonly target: Vector3;
}

/** How far the camera may be from where it was left and still count as untouched, in metres: rounding, not a setting. */
const UNTOUCHED = 1e-3;

/** Whether the page opens with it on, in a window this big: on a phone held upright, where the whole home is too small to make out his face. */
export function opensClose(width: number, height: number, { closerView }: Visuals): boolean {
  return width < height && width < closerView.opensUnder;
}

export function createCloserView(controls: OrbitControls, camera: PerspectiveCamera, visuals: Visuals): CloserView {
  const { closerView } = visuals;
  const viewNow = (): View => ({ position: camera.position.clone(), target: controls.target.clone() });
  const viewOf = ({ position, target }: { readonly position: readonly [number, number, number]; readonly target: readonly [number, number, number] }): View => ({
    position: new Vector3(...position),
    target: new Vector3(...target),
  });
  const rooms: Readonly<Record<Room, View>> = {
    bedroom: viewOf(closerView.rooms.bedroom),
    bathroom: viewOf(closerView.rooms.bathroom),
    kitchen: viewOf(closerView.rooms.kitchen),
    livingArea: viewOf(closerView.rooms.livingArea),
  };
  const watchers: ((on: boolean) => void)[] = [];
  let on = false;
  /** The whole home, as the page opens: it glides back to that, for wherever the visitor had turned the camera may be no good place to watch from. */
  const far = viewNow();
  /** The view it's gliding to, or is at; null when the camera is the visitor's. */
  let goal: View | null = null;
  let start = viewNow();
  let elapsed = 0;
  /** Where the last frame left the camera. If it isn't there any more, someone has moved it. */
  let left = viewNow();

  function set(next: boolean): void {
    on = next;
    for (const watcher of watchers) watcher(on);
  }

  function glideTo(view: View): void {
    if (goal === view) return;
    goal = view;
    start = viewNow();
    elapsed = 0;
  }

  return {
    get on() {
      return on;
    },
    toggle() {
      if (on) {
        glideTo(far);
        set(false);
        return;
      }
      goal = null;
      // Whatever is left of a drag's own glide would count as a new one: use it up.
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = true;
      left = viewNow();
      set(true);
    },
    watch(watcher) {
      watchers.push(watcher);
    },
    update(seconds, mandoAt) {
      const touched = camera.position.distanceTo(left.position) > UNTOUCHED || controls.target.distanceTo(left.target) > UNTOUCHED;
      if (touched) {
        goal = null;
        if (on) set(false);
      }
      if (on && mandoAt !== null) glideTo(mandoAt === "away" ? far : rooms[mandoAt]);
      if (goal && elapsed < closerView.glideSeconds) {
        elapsed = Math.min(closerView.glideSeconds, elapsed + seconds);
        const share = elapsed / closerView.glideSeconds;
        // Off gently, and gently to a stop.
        const eased = share * share * (3 - 2 * share);
        camera.position.lerpVectors(start.position, goal.position, eased);
        controls.target.lerpVectors(start.target, goal.target, eased);
      } else if (!on) {
        // Back at the start: the camera is the visitor's.
        goal = null;
      }
      controls.update();
      left = viewNow();
    },
  };
}
