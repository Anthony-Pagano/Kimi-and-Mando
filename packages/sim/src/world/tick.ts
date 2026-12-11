// The clock tick: the one way the world moves forward in time.
// Real time and fast-forward both call this; only the wait between ticks differs
// (DIALS.time.realTimeMsPerTick vs fastForwardMsPerTick).

import type { WorldEvent, WorldState } from "@kimi-mando/shared";
import { boredomRate, energyRate } from "../actions/catalogue";
import { finishAction, type StepResult } from "../actions/finish-action";
import { DIALS } from "../config/dials";
import { applyNeedRates } from "../needs/apply-need-rates";
import { clamp } from "../util/clamp";
import { isAsleep } from "./status";

const MS_PER_MINUTE = 60 * 1000;

/**
 * The world one tick later:
 * - Mando's needs change for the tick, at his current action's rates (or the
 *   normal awake or asleep ones),
 * - mess builds slowly while he's awake at home,
 * - the clock moves forward by DIALS.time.tickMinutes,
 * - if his action's end time has come, it finishes and its results arrive.
 * Returns a new state and what happened; the state passed in is left untouched.
 * `random` is only used by actions with random results (posting).
 */
export function tick(world: WorldState, random: () => number = Math.random): StepResult {
  const minutes = DIALS.time.tickMinutes;
  const { mando, apartment } = world;
  const activity = mando.activity;

  const asleep = isAsleep(world);
  const needs = applyNeedRates(mando.needs, asleep, minutes, {
    boredomPerHour: activity === null ? undefined : boredomRate(activity.action),
    energyPerHour: activity === null ? undefined : energyRate(activity.action),
  });

  const awakeAtHome = !asleep && mando.location !== "away";
  const messRules = DIALS.apartment.mess;
  const mess = awakeAtHome
    ? clamp(apartment.mess + (messRules.perHourAwakeAtHome * minutes) / 60, messRules.min, messRules.max)
    : apartment.mess;

  const moved: WorldState = {
    ...world,
    time: world.time + minutes * MS_PER_MINUTE,
    mando: { ...mando, needs },
    apartment: { ...apartment, mess },
  };

  if (activity !== null && activity.endsAt <= moved.time) return finishAction(moved, random);
  return { world: moved, events: [] };
}

/** The world after `count` ticks, with every tick's events in order. */
export function runTicks(world: WorldState, count: number, random: () => number = Math.random): StepResult {
  let current = world;
  const events: WorldEvent[] = [];
  for (let i = 0; i < count; i++) {
    const step = tick(current, random);
    current = step.world;
    events.push(...step.events);
  }
  return { world: current, events };
}
