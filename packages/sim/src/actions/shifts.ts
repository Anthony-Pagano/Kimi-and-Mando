// How many pizza shifts Mando has started today. The shop only gives so many a
// day (DIALS.economy.maxShiftsPerDay); the count starts again each Sydney day.

import type { WorldState } from "@kimi-mando/shared";
import { sydneyDate } from "../clock/sydney-time";
import { DIALS } from "../config/dials";

/** Shifts started on the current Sydney day. */
export function shiftsToday(world: WorldState): number {
  const { date, count } = world.mando.shiftsToday;
  return date === sydneyDate(world.time) ? count : 0;
}

/** True once he's had all the shifts the shop gives today. */
export const noShiftsLeftToday = (world: WorldState): boolean => shiftsToday(world) >= DIALS.economy.maxShiftsPerDay;
