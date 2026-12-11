// Facts worked out from the world state rather than stored in it.

import type { WorldState } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";

/** Mando is asleep while his activity is one the dials mark `asleep: true` (sleep, nap). */
export function isAsleep(world: WorldState): boolean {
  const activity = world.mando.activity;
  if (activity === null) return false;
  const entry = DIALS.mandoActions[activity.action];
  return "asleep" in entry && entry.asleep;
}
