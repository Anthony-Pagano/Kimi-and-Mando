import type { LuckEventName, LuckState, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { nextRentDue } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { seq } from "../test-helpers/seq";
import { seededRandom } from "../util/seeded-random";
import { createWorld } from "../world/create-world";
import { tick } from "../world/tick";
import { fireLuck, rollDay, rollWeek, weeklyLuckCap } from "./weekly-luck";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const MONDAY = nextRentDue(START); // Mon 21 Dec 00:00 Sydney
const RENT = DIALS.economy.rentPerWeek;
const SLOTS = ((DIALS.luck.eventHours.to - DIALS.luck.eventHours.from) * 60) / DIALS.time.tickMinutes;

const at = (time: number, luck: Partial<LuckState> = {}, change: Partial<WorldState> = {}): WorldState => {
  const w = createWorld(START);
  return { ...w, time, luck: { ...w.luck, ...luck }, ...change };
};
const due = (name: LuckEventName) => ({ at: MONDAY + 9 * HOUR, name });

describe("the weekly cap", () => {
  it("is 30 + 50 x fortune, rounded down: 60 at the start, never as much as the rent", () => {
    expect(weeklyLuckCap(0.6)).toBe(60);
    expect(weeklyLuckCap(0)).toBe(30);
    expect(weeklyLuckCap(1)).toBe(80);
    expect(weeklyLuckCap(1)).toBeLessThan(RENT);
  });
});

describe("rolling the week", () => {
  it("is a spike week below 0.2, a drought week below 0.35, otherwise typical", () => {
    expect(rollWeek(at(MONDAY), seq(0.19, 0, 0, 0)).world.luck.week).toBe("spike");
    expect(rollWeek(at(MONDAY), seq(0.2)).world.luck.week).toBe("drought");
    expect(rollWeek(at(MONDAY), seq(0.34)).world.luck.week).toBe("drought");
    expect(rollWeek(at(MONDAY), seq(0.35)).world.luck.week).toBe("typical");
  });

  it("starts the week's positive luck at 0 and says what kind of week it is", () => {
    const { world, events } = rollWeek(at(MONDAY, { positiveThisWeek: 40 }), seq(0.5));
    expect(world.luck.positiveThisWeek).toBe(0);
    expect(events).toEqual([{ type: "luckWeekRolled", at: MONDAY, week: "typical" }]);
  });

  it("a spike week schedules one spike event in waking hours in its first six days", () => {
    expect(rollWeek(at(MONDAY), seq(0.1, 0, 0, 0)).world.luck.scheduled).toEqual([{ at: MONDAY + 8 * HOUR, name: "giftMoneyFromFamily" }]);
    const latest = rollWeek(at(MONDAY), seq(0.1, 0.999, 0.999, 0.999)).world.luck.scheduled;
    expect(latest).toEqual([{ at: MONDAY + 5 * 24 * HOUR + 8 * HOUR + (SLOTS - 1) * 5 * MINUTE, name: "taxRefund" }]);
  });
});

describe("rolling a day", () => {
  it("typical and spike weeks: a 20% chance of a small event, between 08:00 and 22:00", () => {
    expect(rollDay(at(MONDAY), seq(0.19, 0, 0)).luck.scheduled).toEqual([{ at: MONDAY + 8 * HOUR, name: "findsMoneyInCouch" }]);
    expect(rollDay(at(MONDAY, { week: "spike" }), seq(0.19, 0.999, 0.999)).luck.scheduled).toEqual([
      { at: MONDAY + 8 * HOUR + (SLOTS - 1) * 5 * MINUTE, name: "scratchieWin" },
    ]);
    expect(rollDay(at(MONDAY), seq(0.2)).luck.scheduled).toEqual([]);
  });

  it("drought weeks: no positive events, and a 15% chance of a cost", () => {
    const drought = at(MONDAY, { week: "drought" });
    expect(rollDay(drought, seq(0.14, 0, 0)).luck.scheduled).toEqual([{ at: MONDAY + 8 * HOUR, name: "parkingFine" }]);
    expect(rollDay(drought, seq(0.15)).luck.scheduled).toEqual([]);
  });
});

describe("luck events happening", () => {
  it("happen at their time, pay from their range, and lift belief: +3 small, +15 spike", () => {
    const w = at(MONDAY + 9 * HOUR, { scheduled: [due("findsMoneyInCouch"), { at: MONDAY + 20 * HOUR, name: "taxRefund" }] });
    const { world, events } = fireLuck(w, seq(0));
    expect(world.coins).toBe(w.coins + 5);
    expect(world.mando.belief).toBe(w.mando.belief + 3);
    expect(world.luck.positiveThisWeek).toBe(5);
    expect(world.luck.scheduled).toEqual([{ at: MONDAY + 20 * HOUR, name: "taxRefund" }]);
    expect(events).toEqual([{ type: "luckEvent", at: w.time, name: "findsMoneyInCouch", coins: 5 }]);

    const spike = fireLuck(at(MONDAY + 9 * HOUR, { scheduled: [due("giftMoneyFromFamily")] }), seq(0.999));
    expect(spike.world.coins).toBe(w.coins + 50);
    expect(spike.world.mando.belief).toBe(w.mando.belief + 15);
  });

  it("positive luck stops at the cap: an event pays only what's left, and nothing once it's reached", () => {
    const nearCap = at(MONDAY + 9 * HOUR, { positiveThisWeek: 55, scheduled: [due("scratchieWin")] });
    expect(fireLuck(nearCap, seq(0.999)).events).toEqual([{ type: "luckEvent", at: nearCap.time, name: "scratchieWin", coins: 5 }]);
    const atCap = at(MONDAY + 9 * HOUR, { positiveThisWeek: 60, scheduled: [due("scratchieWin")] });
    const none = fireLuck(atCap, seq(0.999));
    expect(none.events).toEqual([]);
    expect(none.world.coins).toBe(atCap.coins);
    expect(none.world.luck.scheduled).toEqual([]);
  });

  it("a drought cost takes what he has, never below 0, and costs belief 5", () => {
    const fine = fireLuck(at(MONDAY + 9 * HOUR, { scheduled: [due("parkingFine")] }, { coins: 4 }), seq(0));
    expect(fine.world.coins).toBe(0);
    expect(fine.world.mando.belief).toBe(DIALS.start.belief - 5);
    expect(fine.events).toEqual([{ type: "luckEvent", at: MONDAY + 9 * HOUR, name: "parkingFine", coins: -4 }]);
    expect(fireLuck(at(MONDAY + 9 * HOUR, { scheduled: [due("parkingFine")] }, { coins: 0 }), seq(0)).events).toEqual([]);
  });
});

describe("luck in the tick", () => {
  it("draws no luck dice on an ordinary tick", () => {
    expect(() => tick(createWorld(START), () => 0.5, () => 0.5, seq())).not.toThrow();
  });

  it("rolls the day at Sydney midnight, and on rent day the week first", () => {
    const wednesdayNight = Date.parse("2026-12-16T12:55:00Z"); // Wed 23:55
    expect(tick(at(wednesdayNight), () => 0.5, () => 0.5, seq(0.19, 0, 0)).world.luck.scheduled).toHaveLength(1);
    const sundayNight = { ...at(MONDAY - 5 * MINUTE), coins: 200 };
    const monday = tick(sundayNight, () => 0.5, () => 0.5, seq(0.25, 0.5));
    expect(monday.world.luck.week).toBe("drought");
    expect(monday.events.map((e) => e.type)).toEqual(["rentPaid", "newWeek", "luckWeekRolled"]);
  });
});

describe("over many weeks", () => {
  it("positive luck stays below the rent every week, and a typical week lands at 10 to 25% of rent", () => {
    const random = seededRandom(2026);
    const typicalTotals: number[] = [];
    let w = at(MONDAY);
    for (let week = 0; week < 200; week++) {
      const weekStart = MONDAY + week * 7 * 24 * HOUR;
      w = rollWeek({ ...w, time: weekStart }, random).world;
      for (let day = 0; day < 7; day++) {
        w = rollDay({ ...w, time: weekStart + day * 24 * HOUR }, random);
        w = fireLuck({ ...w, time: weekStart + day * 24 * HOUR + 23 * HOUR }, random).world;
      }
      expect(w.luck.positiveThisWeek).toBeLessThan(RENT);
      expect(w.luck.positiveThisWeek).toBeLessThanOrEqual(weeklyLuckCap(w.fortune));
      if (w.luck.week === "typical") typicalTotals.push(w.luck.positiveThisWeek);
    }
    const mean = typicalTotals.reduce((a, b) => a + b, 0) / typicalTotals.length;
    expect(mean / RENT).toBeGreaterThanOrEqual(DIALS.luck.typicalWeekFractionOfRent.min);
    expect(mean / RENT).toBeLessThanOrEqual(DIALS.luck.typicalWeekFractionOfRent.max);
  });
});
