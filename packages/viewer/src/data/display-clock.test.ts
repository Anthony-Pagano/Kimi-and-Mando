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
});
