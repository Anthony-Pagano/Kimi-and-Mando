// The clock tick: the one way the world moves forward in time.
// Real time and fast-forward both call this; only the wait between ticks differs
// (DIALS.time.realTimeMsPerTick vs fastForwardMsPerTick).

import type { WorldState } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";
import { applyNeedRates } from "../needs/apply-need-rates";
import { clamp } from "../util/clamp";
import { isAsleep } from "./status";

const MS_PER_MINUTE = 60 * 1000;

/**
 * The world one tick later:
 * - the clock moves forward by DIALS.time.tickMinutes,
 * - Mando's needs change for that time, awake or asleep,
 * - mess builds slowly while he's awake at home.
 * Returns a new state; the one passed in is left untouched.
 */
export function tick(world: WorldState): WorldState {
  const minutes = DIALS.time.tickMinutes;
  const { mando, apartment } = world;

  const asleep = isAsleep(world);
  const awakeAtHome = !asleep && mando.location !== "away";
  const messRules = DIALS.apartment.mess;
  const mess = awakeAtHome
    ? clamp(apartment.mess + (messRules.perHourAwakeAtHome * minutes) / 60, messRules.min, messRules.max)
    : apartment.mess;

  return {
    ...world,
    time: world.time + minutes * MS_PER_MINUTE,
    mando: { ...mando, needs: applyNeedRates(mando.needs, asleep, minutes) },
    apartment: { ...apartment, mess },
  };
}

/** The world after `count` ticks. */
export function runTicks(world: WorldState, count: number): WorldState {
  let current = world;
  for (let i = 0; i < count; i++) current = tick(current);
  return current;
}
