// Facts worked out from the world state rather than stored in it.

import type { WorldState } from "@kimi-mando/shared";
import { sleepsDuring } from "../actions/catalogue";

/** Mando is asleep while his activity is one he sleeps through (sleep, nap). */
export function isAsleep(world: WorldState): boolean {
  const activity = world.mando.activity;
  return activity !== null && sleepsDuring(activity.action);
}
