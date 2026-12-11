// Demo: prints one simulated day, hour by hour, so you can watch the clock tick
// and the needs change. Run it with `npm run day`.
//
// Nothing here is simulation logic. Until the sleep action arrives in step 2,
// the demo puts Mando to bed itself, using the two demo-only hours below.

import type { WorldState } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";
import { nextRentDue, toSydneyTime } from "../clock/sydney-time";
import { createWorld } from "../world/create-world";
import { tick } from "../world/tick";

/** Demo stand-in for the sleep action: asleep from 23:00 to 07:00 Sydney time. */
const DEMO_BEDTIME_HOUR = 23;
const DEMO_WAKE_HOUR = 7;

/** Start: Wednesday 16 December 2026, 07:00 Sydney time. */
const DEMO_START = Date.parse("2026-12-15T20:00:00Z");
const DEMO_HOURS = 24;

const MS_PER_HOUR = 60 * 60 * 1000;
const TICKS_PER_HOUR = 60 / DIALS.time.tickMinutes;

function shouldBeAsleep(world: WorldState): boolean {
  const { hour } = toSydneyTime(world.time);
  return hour >= DEMO_BEDTIME_HOUR || hour < DEMO_WAKE_HOUR;
}

function printRow(world: WorldState): void {
  const { needs } = world.mando;
  const asleep = world.mando.activity !== null;
  const hoursToRent = Math.round((nextRentDue(world.time) - world.time) / MS_PER_HOUR);
  const cells = [
    toSydneyTime(world.time).label.padEnd(16),
    (asleep ? "asleep" : "awake").padEnd(7),
    String(Math.round(needs.hunger)).padStart(6),
    String(Math.round(needs.cleanliness)).padStart(6),
    String(Math.round(needs.energy)).padStart(6),
    String(Math.round(needs.boredom)).padStart(7),
    world.apartment.mess.toFixed(1).padStart(5),
    String(hoursToRent).padStart(9),
  ];
  console.log(cells.join(" "));
}

/** Demo stand-in: a sleep activity during the night, none during the day. */
function withDemoSleep(world: WorldState): WorldState {
  const activity = shouldBeAsleep(world)
    ? { action: "sleep" as const, startedAt: world.time, endsAt: world.time + MS_PER_HOUR }
    : null;
  return { ...world, mando: { ...world.mando, activity } };
}

let world = createWorld(DEMO_START);
console.log("Sydney time      state   hunger clean. energy boredom  mess rent in h");

for (let hour = 0; hour <= DEMO_HOURS; hour++) {
  world = withDemoSleep(world);
  printRow(world);
  if (hour === DEMO_HOURS) break;
  for (let t = 0; t < TICKS_PER_HOUR; t++) {
    world = withDemoSleep(world);
    world = tick(world).world;
  }
}
