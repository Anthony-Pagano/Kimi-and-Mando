import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { DIALS } from "../config/dials";
import { applyNeedRates } from "../needs/apply-need-rates";
import { createWorld } from "./create-world";
import { runTicks, tick } from "./tick";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const TICKS_PER_HOUR = 60 / DIALS.time.tickMinutes;

describe("tick", () => {
  it("moves the clock forward one tick", () => {
    expect(tick(createWorld(START)).world.time).toBe(START + DIALS.time.tickMinutes * 60_000);
  });

  it("an hour of ticks matches one awake hour of needs", () => {
    const w = createWorld(START);
    const after = runTicks(w, TICKS_PER_HOUR).world;
    const expected = applyNeedRates(w.mando.needs, false, 60);
    for (const k of ["hunger", "cleanliness", "energy", "boredom"] as const) {
      expect(after.mando.needs[k]).toBeCloseTo(expected[k]);
    }
  });

  it("mess builds 0.5 an hour while awake at home", () => {
    expect(runTicks(createWorld(START), TICKS_PER_HOUR).world.apartment.mess).toBeCloseTo(
      DIALS.start.apartmentMess + DIALS.apartment.mess.perHourAwakeAtHome,
    );
  });

  it("mess doesn't build while Mando is away or asleep", () => {
    const w = createWorld(START);
    const away: WorldState = { ...w, mando: { ...w.mando, location: "away" } };
    const sleeping = { action: "sleep" as const, startedAt: START, endsAt: START + 8 * 3_600_000 };
    const asleep: WorldState = { ...w, mando: { ...w.mando, activity: sleeping } };
    expect(runTicks(away, TICKS_PER_HOUR).world.apartment.mess).toBe(DIALS.start.apartmentMess);
    expect(runTicks(asleep, TICKS_PER_HOUR).world.apartment.mess).toBe(DIALS.start.apartmentMess);
  });

  it("doesn't change the world it was given", () => {
    const w = createWorld(START);
    const copy = structuredClone(w);
    tick(w);
    expect(w).toEqual(copy);
  });

  it("a week of ticks keeps every need between 0 and 100", () => {
    const ticksPerWeek = 7 * 24 * TICKS_PER_HOUR;
    const { needs } = runTicks(createWorld(START), ticksPerWeek).world.mando;
    for (const v of Object.values(needs)) {
      expect(Number.isNaN(v)).toBe(false);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
  });
});
