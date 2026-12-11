// How Mando's needs change just from time passing.
// See docs/design/needs-and-actions.md, "Needs" and "How effects combine".

import type { Needs } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";
import { clamp } from "../util/clamp";

/**
 * Mando's needs after `minutes` have passed, awake or asleep.
 *
 * Awake: each need moves at its awake rate, and boredom at the idle rate.
 * Asleep: each need moves at its asleep rate, and boredom holds steady.
 * If the current action has its own boredom rate, pass it as `boredomPerHour`:
 * it replaces the idle rate (or the hold while asleep).
 * Each change is rate (per hour) x minutes / 60, then kept within 0 to 100.
 */
export function applyNeedRates(
  needs: Needs,
  asleep: boolean,
  minutes: number,
  boredomPerHour?: number,
): Needs {
  const { hunger, cleanliness, energy, boredom, min, max } = DIALS.needs;
  const hours = minutes / 60;
  const change = (value: number, perHour: number) => clamp(value + perHour * hours, min, max);

  return {
    hunger: change(needs.hunger, asleep ? hunger.perHourAsleep : hunger.perHourAwake),
    cleanliness: change(
      needs.cleanliness,
      asleep ? cleanliness.perHourAsleep : cleanliness.perHourAwake,
    ),
    energy: change(needs.energy, asleep ? energy.perHourAsleep : energy.perHourAwake),
    boredom: change(needs.boredom, boredomPerHour ?? (asleep ? 0 : boredom.perHourIdle)),
  };
}
