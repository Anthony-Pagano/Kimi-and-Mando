import type { Needs } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { applyNeedRates } from "./apply-need-rates";

/** Needs at 50, with any values overridden. */
const needs = (n: Partial<Needs>): Needs => ({
  hunger: 50,
  cleanliness: 50,
  energy: 50,
  boredom: 50,
  ...n,
});

// Expected values are the worked examples in docs/design/needs-and-actions.md.
describe("applyNeedRates", () => {
  it("an awake hour: hunger -10, cleanliness -4, energy -1.5, boredom +12", () => {
    const r = applyNeedRates(needs({}), false, 60);
    expect(r.hunger).toBeCloseTo(40);
    expect(r.cleanliness).toBeCloseTo(46);
    expect(r.energy).toBeCloseTo(48.5);
    expect(r.boredom).toBeCloseTo(62);
  });

  it("8 hours asleep: hunger 58 -> 26, cleanliness 36 -> 28, boredom unchanged", () => {
    const r = applyNeedRates(needs({ hunger: 58, cleanliness: 36, boredom: 70 }), true, 480);
    expect(r.hunger).toBeCloseTo(26);
    expect(r.cleanliness).toBeCloseTo(28);
    expect(r.boredom).toBe(70);
  });

  it("sleep refills energy but stops at 100", () => {
    expect(applyNeedRates(needs({ energy: 30 }), true, 480).energy).toBe(100);
  });

  it("a showered morning (100) is about 36 by bedtime, 16 hours later", () => {
    expect(applyNeedRates(needs({ cleanliness: 100 }), false, 960).cleanliness).toBeCloseTo(36);
  });

  it("waking boredom 45 is restless (over 50) within 30 idle minutes", () => {
    expect(applyNeedRates(needs({ boredom: 45 }), false, 30).boredom).toBeGreaterThan(50);
  });

  it("needs never go below 0 or above 100", () => {
    const r = applyNeedRates(needs({ hunger: 5, boredom: 95 }), false, 60);
    expect(r.hunger).toBe(0);
    expect(r.boredom).toBe(100);
  });

  it("does not change the needs it was given", () => {
    const before = needs({});
    applyNeedRates(before, false, 60);
    expect(before).toEqual(needs({}));
  });

  describe("with an action's own boredom rate", () => {
    it("a 4-hour shift (+15 an hour) adds 60: 40 -> 100", () => {
      expect(applyNeedRates(needs({ boredom: 40 }), false, 240, { boredomPerHour: 15 }).boredom).toBeCloseTo(100);
    });

    it("3 hours of gaming (-25 an hour) takes 90 back to about 15", () => {
      expect(applyNeedRates(needs({ boredom: 90 }), false, 180, { boredomPerHour: -25 }).boredom).toBeCloseTo(15);
    });

    it("a rate of 0 holds boredom steady while awake", () => {
      expect(applyNeedRates(needs({ boredom: 70 }), false, 60, { boredomPerHour: 0 }).boredom).toBe(70);
    });

    it("the rate replaces the hold while asleep too", () => {
      expect(applyNeedRates(needs({ boredom: 70 }), true, 60, { boredomPerHour: -10 }).boredom).toBeCloseTo(60);
    });
  });

  it("an action's energy rate replaces the asleep gain (a nap)", () => {
    expect(applyNeedRates(needs({ energy: 50 }), true, 60, { energyPerHour: 0 }).energy).toBe(50);
  });
});
