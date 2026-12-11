import { describe, expect, it } from "vitest";
import { DIALS } from "./dials";

// These tests don't run the simulation. They only check that the numbers in
// dials.ts agree with each other, so a typo while tuning gets caught.

describe("dials", () => {
  it("content payout chances add up to 1, with and without Kimi's idea", () => {
    const { flop, decent, viral } = DIALS.contentPayouts;
    expect(flop.chance + decent.chance + viral.chance).toBeCloseTo(1);
    expect(
      flop.chanceWithKimiIdea + decent.chanceWithKimiIdea + viral.chanceWithKimiIdea,
    ).toBeCloseTo(1);
  });

  it("filming earns under a fifth of a shift's pay per hour, on average", () => {
    // Content is the dream, not the income: only shifts pay the rent.
    const average = (r: { min: number; max: number }) => (r.min + r.max) / 2;
    const { flop, decent, viral } = DIALS.contentPayouts;
    const perPost = [flop, decent, viral].reduce((sum, o) => sum + o.chance * average(o.coins), 0);
    const { filmContent, workShift } = DIALS.mandoActions;
    const filmingPerHour = perPost / (filmContent.minutes / 60);
    const shiftPerHour = workShift.coins / (workShift.minutes / 60);
    expect(filmingPerHour).toBeLessThan(shiftPerHour / 5);
  });

  it("two videos in a day cost more energy than a shift", () => {
    const { filmContent, workShift } = DIALS.mandoActions;
    expect(2 * -filmContent.energy).toBeGreaterThan(-workShift.energy);
  });

  it("weekly luck cap stays below rent even at the best fortune", () => {
    // The core rule: luck alone can never pay the rent.
    const { base, perFortune } = DIALS.luck.weeklyCap;
    const bestCap = base + perFortune * DIALS.fortune.max;
    expect(bestCap).toBeLessThan(DIALS.economy.rentPerWeek);
  });

  it("starting fortune gives the values the docs quote", () => {
    const f = DIALS.fortune.starting;
    const { weeklyCap } = DIALS.luck;
    const { weeklyBudget } = DIALS.kimiPoints;
    expect(Math.floor(weeklyCap.base + weeklyCap.perFortune * f)).toBe(60);
    expect(Math.floor(weeklyBudget.base + weeklyBudget.perFortune * f)).toBe(50);
    expect(DIALS.persuadability.base - f).toBeCloseTo(0.9);
  });

  it("every action duration is a whole number of ticks", () => {
    const tick = DIALS.time.tickMinutes;
    const actions = [
      ...Object.values(DIALS.mandoActions),
      ...Object.values(DIALS.kimiActions),
    ];
    for (const action of actions) {
      if (!("minutes" in action)) continue; // "wait" has no fixed duration
      const m = action.minutes;
      const values = typeof m === "number" ? [m] : [m.min, m.max];
      for (const v of values) expect(v % tick).toBe(0);
    }
  });

  it("week type chances leave room for typical weeks", () => {
    const { spikeWeekChance, droughtWeekChance } = DIALS.luck;
    expect(spikeWeekChance + droughtWeekChance).toBeLessThan(1);
  });
});
