import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { sydneyDate } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { createWorld } from "../world/create-world";
import { ruleBreaks } from "../world/rules";
import { runTicks } from "../world/tick";
import { checkAction } from "./check-action";
import { startAction } from "./start-action";
import { shiftsToday } from "./shifts";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const HOUR = 3_600_000;
const MAX = DIALS.economy.maxShiftsPerDay;
const ticksPerShift = DIALS.mandoActions.workShift.minutes / DIALS.time.tickMinutes;

function workShift(world: WorldState): WorldState {
  const started = startAction(world, { action: "workShift" });
  if (!started.ok) throw new Error(started.reason);
  return runTicks(started.world, ticksPerShift).world;
}

/** A world where he's already worked the most shifts the shop gives in a day. */
const atTheLimit = (): WorldState => {
  const w = createWorld(START);
  return { ...w, mando: { ...w.mando, shiftsToday: { date: sydneyDate(START), count: MAX } } };
};

describe("shifts per day", () => {
  it("the pizza shop gives him at most 2 shifts a day", () => {
    expect(MAX).toBe(2);
    let w = createWorld(START);
    for (let i = 0; i < MAX; i++) w = workShift(w);
    expect(shiftsToday(w)).toBe(MAX);
    expect(checkAction(w, { action: "workShift" })).toMatch(/no more shifts today/i);
  });

  it("counts again from the next Sydney day", () => {
    const tomorrow = { ...atTheLimit(), time: START + 24 * HOUR };
    expect(shiftsToday(tomorrow)).toBe(0);
    expect(checkAction(tomorrow, { action: "workShift" })).toBeNull();
    expect(shiftsToday(workShift(tomorrow))).toBe(1);
  });

  it("a shift started at 23:00 counts for that day; after midnight the new day has its own two", () => {
    const tuesday2300 = Date.parse("2026-12-15T12:00:00Z"); // Tue 23:00 Sydney
    const lateShift = workShift(createWorld(tuesday2300)); // ends Wed 03:00
    expect(lateShift.mando.shiftsToday).toEqual({ date: "2026-12-15", count: 1 });
    expect(shiftsToday(lateShift)).toBe(0);
    let w = lateShift;
    for (let i = 0; i < MAX; i++) w = workShift(w);
    expect(checkAction(w, { action: "workShift" })).toMatch(/no more shifts today/i);
  });

  it("the late-night grind is a side gig, not a shift, so it's still open", () => {
    expect(checkAction(atTheLimit(), { action: "lateNightGrind" })).toBeNull();
  });

  it("more shifts in a day than the shop gives breaks the rules", () => {
    const w = atTheLimit();
    const over = { ...w, mando: { ...w.mando, shiftsToday: { date: sydneyDate(START), count: MAX + 1 } } };
    expect(ruleBreaks(over).map((b) => b.detail)).toEqual([`Mando worked ${MAX + 1} shifts today; the shop gives at most ${MAX}.`]);
    expect(ruleBreaks(w)).toEqual([]);
  });
});
