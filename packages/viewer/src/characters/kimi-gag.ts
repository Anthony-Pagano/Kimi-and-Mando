// What one of Kimi's gags at home needs to know of the room: where the
// thing is that she reaches for (what's under her, or his hand), and whether
// there's room for everything she does in it. She can be beside him anywhere
// in the home, and a big move that's fine over open floor would take her
// through a wall in the bathroom: there, the gag just isn't for now.

import { Vector3 } from "three";
import { degrees, type KimiActionGag, type Visuals } from "../config/visuals";
import { addGesture, restingOffsets } from "./kimi-gestures";
import type { KimiSteering } from "./kimi-steer";

/** How things stand as she's about to have it. */
export interface KimiGagPlace {
  /** Where her feet are, in the room, and which way she'll be turned for it, in degrees. */
  readonly at: Vector3;
  readonly facing: number;
  /** The hand of his that's nearest to her, if it's there to reach for. */
  readonly hisHand?: Vector3;
}

/** The point in the room the gag takes her feet to, written into `out`; or null if there's none to be had (he's under her, or it reaches for nothing). */
export function reachOf(gag: KimiActionGag, { at, hisHand }: KimiGagPlace, steering: KimiSteering, out: Vector3): Vector3 | null {
  if (gag.reaches === "hisHand") return hisHand ? out.copy(hisHand) : null;
  if (gag.reaches !== "below") return null;
  const top = steering.under(at);
  return top === Infinity ? null : out.copy(at).setY(top);
}

const offsets = restingOffsets();
const reaching = new Vector3();
const point = new Vector3();

/** Whether there's room for all of the gag's moves from where she is: she goes through nothing, and not through him. */
export function roomFor(gag: KimiActionGag, place: KimiGagPlace, steering: KimiSteering, visuals: Visuals): boolean {
  const { gestures, gagRoom, steering: { size } } = visuals.characters.kimi;
  const target = reachOf(gag, place, steering, reaching);
  if (gag.reaches && !target) return false;
  const angle = degrees(place.facing);
  for (let seconds = 0; seconds <= gag.seconds; seconds += gagRoom.every) {
    Object.assign(offsets, restingOffsets());
    addGesture(offsets, gestures[gag.gesture], seconds, 1);
    const { side, up, forward, reach } = offsets;
    point.copy(place.at);
    if (target) point.lerp(target, reach);
    point.x += Math.cos(angle) * side + Math.sin(angle) * forward;
    point.z += Math.cos(angle) * forward - Math.sin(angle) * side;
    // Her feet may touch what she comes down on: the room she keeps under them is for what she carries.
    point.y += up + (gag.reaches === "below" ? size.down * Math.max(0, reach) : 0);
    // At his hand she's as near him as she means to be.
    if (gag.reaches === "hisHand" && reach > 0) continue;
    if (steering.roomAt(point) < gagRoom.share) return false;
  }
  return true;
}
