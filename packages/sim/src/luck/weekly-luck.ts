// Weekly luck (economy-and-luck.md, "Weekly randomness", "Luck events",
// "Weekly cap", "Belief").
//
// - Each Monday, the week is rolled: a spike week, a drought week or a typical one.
// - Each Sydney day, at midnight, the day is rolled: maybe one event, scheduled
//   for a waking hour that day.
// - When an event's time comes, it happens. Positive luck stops at the weekly
//   cap, and costs never take coins below 0.
// Mando never hears the word "luck"; he just meets the events.

import { LUCK_EVENTS, type LuckEventName, type LuckWeek, type WorldEvent, type WorldState } from "@kimi-mando/shared";
import type { StepResult } from "../actions/finish-action";
import { randomInt } from "../content/roll-payout";
import { DIALS } from "../config/dials";
import { clamp } from "../util/clamp";

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

type Kind = "small" | "spike" | "drought";
const kindOf = (name: LuckEventName): Kind => DIALS.luckEvents[name].kind;
const eventsOfKind = (kind: Kind): readonly LuckEventName[] => LUCK_EVENTS.filter((name) => kindOf(name) === kind);

/** The most positive luck a week can bring: base + perFortune * fortune, rounded down. Always below the rent. */
export function weeklyLuckCap(fortune: number): number {
  const { base, perFortune } = DIALS.luck.weeklyCap;
  return Math.floor(base + perFortune * fortune);
}

/** One of `list`, picked by the next random number. */
function pick<T>(list: readonly T[], random: () => number): T {
  const item = list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  if (item === undefined) throw new Error("pick from an empty list");
  return item;
}

/** A 5-minute mark in the waking hours of the day starting at `dayStart`. */
function wakingTime(dayStart: number, random: () => number): number {
  const { from, to } = DIALS.luck.eventHours;
  const tick = DIALS.time.tickMinutes;
  const slots = ((to - from) * 60) / tick;
  const slot = Math.min(slots - 1, Math.floor(random() * slots));
  return dayStart + (from * 60 + slot * tick) * MS_PER_MINUTE;
}

/** Monday: roll the week (spike below 0.2, drought below 0.35, otherwise typical) and start its count at 0. */
export function rollWeek(world: WorldState, random: () => number): StepResult {
  const { spikeWeekChance, droughtWeekChance, spikeWithinDays, spikeEventsPerSpikeWeek } = DIALS.luck;
  const roll = random();
  const week: LuckWeek = roll < spikeWeekChance ? "spike" : roll < spikeWeekChance + droughtWeekChance ? "drought" : "typical";

  const scheduled: { at: number; name: LuckEventName }[] = [];
  if (week === "spike") {
    for (let i = 0; i < spikeEventsPerSpikeWeek; i++) {
      const name = pick(eventsOfKind("spike"), random);
      const day = Math.min(spikeWithinDays - 1, Math.floor(random() * spikeWithinDays));
      scheduled.push({ at: wakingTime(world.time + day * MS_PER_DAY, random), name });
    }
  }
  return {
    world: { ...world, luck: { week, positiveThisWeek: 0, scheduled } },
    events: [{ type: "luckWeekRolled", at: world.time, week }],
  };
}

/** Midnight: maybe schedule one event for today's waking hours. Drought weeks get costs, never windfalls. */
export function rollDay(world: WorldState, random: () => number): WorldState {
  const drought = world.luck.week === "drought";
  const chance = drought ? DIALS.luck.droughtCostChancePerDay : DIALS.luck.smallEventChancePerDay;
  if (random() >= chance) return world;
  const name = pick(eventsOfKind(drought ? "drought" : "small"), random);
  const event = { at: wakingTime(world.time, random), name };
  return { ...world, luck: { ...world.luck, scheduled: [...world.luck.scheduled, event] } };
}

const BELIEF_CHANGE: Readonly<Record<Kind, number>> = {
  small: DIALS.belief.change.smallLuckEvent,
  spike: DIALS.belief.change.spikeLuckEvent,
  drought: DIALS.belief.change.droughtCost,
};

/** Every scheduled event whose time has come happens now, in order. */
export function fireLuck(world: WorldState, random: () => number): StepResult {
  const dueNow = world.luck.scheduled.filter((e) => e.at <= world.time);
  if (dueNow.length === 0) return { world, events: [] };

  let next: WorldState = { ...world, luck: { ...world.luck, scheduled: world.luck.scheduled.filter((e) => e.at > world.time) } };
  const events: WorldEvent[] = [];
  for (const { name } of dueNow) {
    const rolled = randomInt(random, DIALS.luckEvents[name].coins);
    // Windfalls stop at the weekly cap; costs take only what he has.
    const coins = rolled >= 0 ? Math.min(rolled, weeklyLuckCap(next.fortune) - next.luck.positiveThisWeek) : Math.max(rolled, -next.coins);
    if (coins === 0 || (rolled > 0 && coins < 0)) continue;
    const { min, max } = DIALS.belief;
    next = {
      ...next,
      coins: next.coins + coins,
      mando: { ...next.mando, belief: clamp(next.mando.belief + BELIEF_CHANGE[kindOf(name)], min, max) },
      luck: { ...next.luck, positiveThisWeek: next.luck.positiveThisWeek + Math.max(0, coins) },
    };
    events.push({ type: "luckEvent", at: world.time, name, coins });
  }
  return { world: next, events };
}
