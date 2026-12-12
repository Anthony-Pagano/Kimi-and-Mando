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
const way = new Vector3();

/** Puts `out` at a place measured from hers: to her left, up, and forward, as she's turned. */
function fromHer({ at, facing }: KimiGagPlace, [side, up, forward]: readonly [number, number, number], out: Vector3): Vector3 {
  const angle = degrees(facing);
  return out.set(at.x + Math.cos(angle) * side + Math.sin(angle) * forward, at.y + up, at.z - Math.sin(angle) * side + Math.cos(angle) * forward);
}

/** Whether what the gag puts on the floor (a list that unrolls across it) has clear floor to lie on, all along its way. */
function floorFor({ things = {} }: KimiActionGag, place: KimiGagPlace, steering: KimiSteering, visuals: Visuals): boolean {
  const { below, touches } = visuals.characters.kimi.gagRoom;
  for (const { keys } of Object.values(things)) {
    const low = keys.filter(({ on, to }) => on === "place" && to[1] < -below);
    for (let index = 0; index < low.length; index++) {
      const [from, to] = [low[index]!.to, (low[index + 1] ?? low[index]!).to];
      for (const share of [0, 0.25, 0.5, 0.75, 1]) {
        fromHer(place, [0, 1, 2].map((axis) => from[axis]! + (to[axis]! - from[axis]!) * share) as [number, number, number], point);
        const height = point.y;
        // Looked at from where she is: nothing between her and the floor there.
        if (Math.abs(height - steering.under(point.setY(place.at.y))) > touches) return false;
      }
    }
  }
  return true;
}

/** Whether there's room for all of the gag's moves from where she is: she goes through nothing, and not through him. */
export function roomFor(gag: KimiActionGag, place: KimiGagPlace, steering: KimiSteering, visuals: Visuals): boolean {
  const { gestures, gagRoom, steering: { size } } = visuals.characters.kimi;
  const target = reachOf(gag, place, steering, reaching);
  if ((gag.reaches && !target) || !floorFor(gag, place, steering, visuals)) return false;
  for (let seconds = 0; seconds <= gag.seconds; seconds += gagRoom.every) {
    Object.assign(offsets, restingOffsets());
    addGesture(offsets, gestures[gag.gesture], seconds, 1);
    const { side, up, forward, reach } = offsets;
    // Her feet may touch what she comes down on: the room she keeps under them is for what she carries.
    fromHer(place, [side, up + (gag.reaches === "below" ? size.down * reach : 0), forward], point);
    if (target) point.addScaledVector(way.subVectors(target, place.at), reach);
    // At his hand she's as near him as she means to be.
    if (gag.reaches === "hisHand" && reach > 0) continue;
    if (!steering.roomAt(point, place.at, gagRoom.share)) return false;
  }
  return true;
}
