// The clock tick: the one way the world moves forward in time.
// Real time and fast-forward both call this; only the wait between ticks differs
// (the server waits for the real clock in real time, DIALS.time.fastForwardMsPerTick in fast-forward).

import type { WorldEvent, WorldState } from "@kimi-mando/shared";
import { activityBoredomRate, energyRate } from "../actions/catalogue";
import { finishAction, type StepResult } from "../actions/finish-action";
import { nextRentDue, sydneyDate } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { updateHobbies } from "../interests/hobbies";
import { packAway } from "../interests/hobby-items";
import { fadeInterests } from "../interests/interests";
import { findItems } from "../items/hidden-items";
import { fireLuck, rollDay, rollWeek } from "../luck/weekly-luck";
import { finishKimiAction } from "../kimi/kimi-actions";
import { isFun } from "../kimi/kimi-catalogue";
import { applyNeedRates } from "../needs/apply-need-rates";
import { clamp } from "../util/clamp";
import { rentDay, startMovingOut } from "./rent-day";
import { isAsleep } from "./status";

const MS_PER_MINUTE = 60 * 1000;

/**
 * The world one tick later:
 * - Mando's needs change for the tick, at his current action's rates (or the
 *   normal awake or asleep ones),
 * - mess builds slowly while he's awake at home,
 * - the clock moves forward by DIALS.time.tickMinutes,
 * - if his action's end time has come, it finishes and its results arrive,
 * - then the same for Kimi's action (her own fun also ends if he's just come home),
 * - if the weekly rent deadline has passed, rent day: the rent is taken or he's
 *   evicted, fortune moves and Kimi's points reset (rent-day.ts),
 * - an interest he has left alone for too long is off his list, one he has
 *   stuck with becomes a hobby, a hobby he neglects can drop a level, and what
 *   belongs to a hobby that's over is packed away,
 * - after an eviction, moving out starts as soon as he's free,
 * - and while he's awake at home, he might stumble on a hidden item.
 * Returns a new state and what happened; the state passed in is left untouched.
 * `findRandom` is used for finding hidden things and `luckRandom` for the week's
 * luck. They're separate so a seeded run keeps the same luck whatever gets hidden.
 */
export function tick(
  world: WorldState,
  findRandom: () => number = Math.random,
  luckRandom: () => number = findRandom,
): StepResult {
  const minutes = DIALS.time.tickMinutes;
  const { mando, apartment } = world;
  const activity = mando.activity;

  const asleep = isAsleep(world);
  const needs = applyNeedRates(mando.needs, asleep, minutes, {
    boredomPerHour: activity === null ? undefined : activityBoredomRate(activity),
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

  let step: StepResult = { world: moved, events: [] };
  if (activity !== null && activity.endsAt <= moved.time) step = finishAction(moved, findRandom);
  const kimiActivity = step.world.kimi.activity;
  // Her own fun is for while he's out: him walking in ends it.
  const caught = kimiActivity !== null && isFun(kimiActivity.action) && step.world.mando.location !== "away";
  if (kimiActivity !== null && (kimiActivity.endsAt <= moved.time || caught)) step = then(step, finishKimiAction(step.world));
  if (nextRentDue(world.time) <= moved.time) {
    step = then(step, rentDay(step.world));
    step = then(step, rollWeek(step.world, luckRandom));
  }
  if (sydneyDate(world.time) !== sydneyDate(moved.time)) step = { ...step, world: rollDay(step.world, luckRandom) };
  step = then(step, fireLuck(step.world, luckRandom));
  step = then(step, fadeInterests(step.world));
  step = then(step, updateHobbies(step.world));
  step = { ...step, world: packAway(step.world) };
  // After an eviction, moving out starts the moment he's free (right away, or when he wakes).
  if (step.world.mando.movingOutPending && step.world.mando.activity === null) step = then(step, startMovingOut(step.world));
  // While he's awake at home, he might stumble on something Kimi hid. Not while
  // searching: the search has its own roll.
  const home = step.world.mando.location !== "away";
  const searching = activity?.action === "searchForItem";
  if (home && !searching && !isAsleep(step.world)) step = then(step, findItems(step.world, findRandom, false));
  return step;
}

/** Runs `next` after `first`, keeping both steps' events in order. */
function then(first: StepResult, next: StepResult): StepResult {
  return { world: next.world, events: [...first.events, ...next.events] };
}

/** The world after `count` ticks, with every tick's events in order. */
export function runTicks(
  world: WorldState,
  count: number,
  findRandom: () => number = Math.random,
  luckRandom: () => number = findRandom,
): StepResult {
  let current = world;
  const events: WorldEvent[] = [];
  for (let i = 0; i < count; i++) {
    const step = tick(current, findRandom, luckRandom);
    current = step.world;
    events.push(...step.events);
  }
  return { world: current, events };
}
