// Kimi's gestures: what each action adds to her hovering (leaning in to
// talk, drooping wings, scribbling). Each is worked out from the config and
// the seconds since it began, so the same moment always looks the same.
// The animator (kimi-motion.ts) adds the result to her usual motion.

import { KIMI_GESTURE_PARTS, type KimiGesture, type KimiGesturePart, type KimiMove } from "../config/visuals";

/** How far a gesture moves each part of her, and the share it leaves of her usual motion. */
export type GestureOffsets = Record<KimiGesturePart, number> & Record<"wingSpeed" | "wingSwing" | "bob" | "sway", number>;

/** No gesture: nothing moved, and all of her usual motion. */
export function restingOffsets(): GestureOffsets {
  const parts = Object.fromEntries(KIMI_GESTURE_PARTS.map((part) => [part, 0])) as Record<KimiGesturePart, number>;
  return { ...parts, wingSpeed: 1, wingSwing: 1, bob: 1, sway: 1 };
}

/** Rises smoothly from 0 to 1 over the first `rise` of `share` 0 to 1, stays up, and goes back over the last `fall` of it. */
function riseAndFall(share: number, rise: number, fall: number): number {
  const up = Math.min(1, share / rise, (1 - share) / fall);
  return up * up * (3 - 2 * up);
}

/** How far a movement has moved its part, `seconds` into the gesture: nothing at its start, its end, and between repeats. */
export function moveAt(move: Omit<KimiMove, "part">, seconds: number): number {
  let into = seconds - (move.after ?? 0);
  if (into < 0) return 0;
  if (move.every !== undefined) into %= move.every;
  if (into >= move.lasts) return 0;
  const share = into / move.lasts;
  const turns = 2 * Math.PI * (move.times ?? 1) * share;
  if (move.shape === "swing") return move.by * Math.sin(turns);
  if (move.shape === "loop") return (move.by * (1 - Math.cos(turns))) / 2;
  if (move.shape === "turn") return move.by * share;
  const rise = move.snap === undefined ? 1 / 4 : Math.min(1 / 2, move.snap / move.lasts);
  return move.by * riseAndFall(share, rise, move.back === undefined ? rise : move.back / move.lasts);
}

/** The same turn the short way round: 300° to the left is 60° to the right. */
const shortWay = (angle: number): number => angle - 360 * Math.round(angle / 360);

/**
 * Adds a gesture to `offsets`, `seconds` into it, at `weight` (0 = not at all,
 * 1 = fully), so gestures can blend. With `shortest`, a turn she's in the
 * middle of counts the short way round: broken off late in a loop she goes on
 * to the end of it, rather than all the way back.
 */
export function addGesture(offsets: GestureOffsets, gesture: KimiGesture, seconds: number, weight: number, shortest = false): void {
  for (const part of KIMI_GESTURE_PARTS) offsets[part] += weight * (gesture.pose?.[part] ?? 0);
  for (const move of gesture.moves ?? []) {
    const by = moveAt(move, seconds);
    offsets[move.part] += weight * (shortest && move.shape === "turn" ? shortWay(by) : by);
  }
  for (const share of ["wingSpeed", "wingSwing", "bob", "sway"] as const) offsets[share] += weight * ((gesture[share] ?? 1) - 1);
}
