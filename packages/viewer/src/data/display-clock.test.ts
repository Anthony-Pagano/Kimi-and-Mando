import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createDisplayClock } from "./display-clock";
import type { WorldUpdate } from "./feed";
import { mockStartState } from "./mock-script";

const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const MINUTE = 60_000;

/** An update at game time `time`, with the given pace and limit. */
function at(time: number, extra: { pace?: number; until?: number } = {}): WorldUpdate {
  return { state: { ...start, time }, log: [], ...extra };
}

describe("the display clock", () => {
  it("has no time before any update", () => {
    expect(createDisplayClock().now(0)).toBeNull();
  });

  it("runs on from the update's time at its pace", () => {
    const clock = createDisplayClock();
    clock.receive(at(start.time, { pace: 60 }), 5_000);
    expect(clock.now(5_000)).toBe(start.time);
    // A second of real time at 60 game ms per real ms: a game minute.
    expect(clock.now(6_000)).toBe(start.time + MINUTE);
  });

  it("stops at the update's limit", () => {
    const clock = createDisplayClock();
    clock.receive(at(start.time, { pace: 60, until: start.time + 2 * MINUTE }), 0);
    expect(clock.now(60_000)).toBe(start.time + 2 * MINUTE);
  });

  it("has run on since, if the world is told some while after", () => {
    const clock = createDisplayClock();
    clock.receive({ ...at(start.time, { pace: 1, until: start.time + 10 * MINUTE }), ago: 3 * MINUTE }, 5_000);
    expect(clock.now(5_000)).toBe(start.time + 3 * MINUTE);
    expect(clock.now(5_000 + MINUTE)).toBe(start.time + 4 * MINUTE);
  });

  it("stands still at pace 0, or with no pace", () => {
    const paused = createDisplayClock();
    paused.receive(at(start.time, { pace: 0 }), 0);
    expect(paused.now(10_000)).toBe(start.time);
    const unknown = createDisplayClock();
    unknown.receive(at(start.time), 0);
    expect(unknown.now(10_000)).toBe(start.time);
  });

  it("starts again from a later update, even one with an earlier time (a new game)", () => {
    const clock = createDisplayClock();
    clock.receive(at(start.time + 60 * MINUTE, { pace: 60 }), 0);
    clock.receive(at(start.time, { pace: 0 }), 1_000);
    expect(clock.now(2_000)).toBe(start.time);
  });

  /** The same, with Mando partway through an action begun at `startedAt`. */
  const cleaning = (time: number, startedAt: number, extra: { pace?: number; until?: number } = {}): WorldUpdate => ({
    log: [],
    ...extra,
    state: { ...start, time, mando: { ...start.mando, activity: { action: "deepClean", startedAt, endsAt: startedAt + 90 * MINUTE } } },
  });

  it("never goes back within an action: it waits for the world to catch up", () => {
    const clock = createDisplayClock();
    clock.receive(cleaning(start.time, start.time, { pace: 60, until: start.time + 10 * MINUTE }), 0);
    expect(clock.now(8_000)).toBe(start.time + 8 * MINUTE);
    // Paused (or reconnected): the world resends the last tick's time.
    clock.receive(cleaning(start.time, start.time, { pace: 0 }), 8_000);
    expect(clock.now(9_000)).toBe(start.time + 8 * MINUTE);
    // A slow step: the next tick is still behind what's shown. Held, then on once the world passes it.
    clock.receive(cleaning(start.time + 5 * MINUTE, start.time, { pace: 60, until: start.time + 15 * MINUTE }), 10_000);
    expect(clock.now(11_000)).toBe(start.time + 8 * MINUTE);
    expect(clock.now(14_000)).toBe(start.time + 9 * MINUTE);
  });

  it("takes the world's time when he starts something new", () => {
    const clock = createDisplayClock();
    clock.receive(cleaning(start.time, start.time, { pace: 60 }), 0);
    const next = start.time + 5 * MINUTE;
    clock.receive(cleaning(next, next, { pace: 0 }), 8_000);
    expect(clock.now(8_000)).toBe(next);
  });

  it("starts again for a new game, whose time is before the last update's", () => {
    const clock = createDisplayClock();
    clock.receive(cleaning(start.time + 60 * MINUTE, start.time, { pace: 60 }), 0);
    clock.receive(cleaning(start.time + 30 * MINUTE, start.time, { pace: 0 }), 1_000);
    expect(clock.now(2_000)).toBe(start.time + 30 * MINUTE);
  });

  it("counts the time since the world was like this, if it's told some while after", () => {
    const clock = createDisplayClock();
    clock.receive({ ...at(start.time, { pace: 1, until: start.time + 10 * MINUTE }), ago: 3 * MINUTE }, 5_000);
    expect(clock.now(5_000)).toBe(start.time + 3 * MINUTE);
    expect(clock.now(5_000 + 20 * MINUTE)).toBe(start.time + 10 * MINUTE);
  });

  it("goes exactly where a jump says, also back or on within one action", () => {
    const clock = createDisplayClock();
    clock.receive(at(start.time, { pace: 1 }), 0);
    const there = start.time + 5 * MINUTE;
    // The shown time has run past that moment by now.
    clock.receive({ ...at(there, { pace: 0 }), jump: { to: "past", turn: null } }, 8 * MINUTE);
    expect(clock.now(20 * MINUTE)).toBe(there);
  });
});
