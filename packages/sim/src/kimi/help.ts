// Kimi's help as Mando meets it: her plan for today, and her note when he reads it.

import type { WorldState } from "@kimi-mando/shared";
import { toSydneyTime } from "../clock/sydney-time";

/** The Sydney date of a moment, like "Wed 16 Dec". */
const sydneyDay = (time: number) => toSydneyTime(time).label.split(" ").slice(0, 3).join(" ");

/** Her plan, if she made it on the current Sydney day; a plan only lasts the day. */
export function planFor(world: WorldState): string | null {
  const plan = world.help.plan;
  if (plan === null || sydneyDay(plan.madeAt) !== sydneyDay(world.time)) return null;
  return plan.text;
}

/** He reads her note: it's returned and taken off the door. */
export function readNote(world: WorldState): { readonly world: WorldState; readonly note: string | null } {
  const note = world.help.note;
  if (note === null) return { world, note };
  return { world: { ...world, help: { ...world.help, note: null } }, note };
}
