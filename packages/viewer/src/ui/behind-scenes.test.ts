// @vitest-environment happy-dom
import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { UpdateListener, WorldSource } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { addBehindScenes, timeLeft } from "./behind-scenes";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));

/** A source the test drives. */
function fakeSource() {
  const listeners = new Set<UpdateListener>();
  const source: WorldSource = {
    subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    start() {},
    stop() {},
  };
  const send = (state: WorldState): void => {
    for (const listener of listeners) listener({ state, log: [] });
  };
  return { source, send };
}

/** The line on a page with `?stats`, and a way to send it states. */
function withStats() {
  const { source, send } = fakeSource();
  const line = addBehindScenes(document.createElement("div"), source, new URLSearchParams("?stats"), VISUALS)!;
  const value = (name: string) => line.querySelector<HTMLElement>(`[data-value="${name}"]`)!.textContent;
  return { line, send, value };
}

describe("what's behind the scenes", () => {
  it("is on the page only with ?stats", () => {
    const container = document.createElement("div");
    const { source } = fakeSource();
    expect(addBehindScenes(container, source, new URLSearchParams(""), VISUALS)).toBeNull();
    expect(addBehindScenes(container, source, new URLSearchParams("?live&controls"), VISUALS)).toBeNull();
    expect(container.childElementCount).toBe(0);
    addBehindScenes(container, source, new URLSearchParams("?live&stats"), VISUALS);
    expect(container.childElementCount).toBe(1);
  });

  it("shows the other numbers with their labels", () => {
    const { send, value, line } = withStats();
    send({
      ...start,
      coins: 91,
      fortune: 0.4237,
      content: { ...start.content, followers: 12, unpostedVideos: 2 },
      kimi: { ...start.kimi, points: 37 },
      mando: { ...start.mando, belief: 71.6, shiftsToday: { date: "2026-12-09", count: 1 } },
      record: { weeksSurvived: 7, evictions: 3 },
      apartment: { mess: 63.7, fridge: { meals: 8, preppedMeals: 2 } },
    });
    expect(value("unpostedVideos")).toBe("2");
    expect(value("belief")).toBe("72");
    expect(value("shiftsToday")).toBe("1");
    expect(value("kimiPoints")).toBe("37");
    expect(value("fortune")).toBe("0.42");
    expect(value("weeksSurvived")).toBe("7");
    expect(value("evictions")).toBe("3");
    expect(value("mess")).toBe("64");
    expect(value("fridgeMeals")).toBe("8 (2 prepped)");
    // Each value has its label.
    const labels = [...line.querySelectorAll("dt")].map((label) => label.textContent);
    expect(labels).toContain("Kimi's points");
    expect(labels).toContain("Mess");
    expect(labels).toContain("Fridge meals");
  });

  it("leaves out prepped meals when there are none", () => {
    const { send, value } = withStats();
    send({ ...start, apartment: { ...start.apartment, fridge: { meals: 3, preppedMeals: 0 } } });
    expect(value("fridgeMeals")).toBe("3");
  });

  it("counts shifts from an earlier day as none today", () => {
    const { send, value } = withStats();
    send({ ...start, mando: { ...start.mando, shiftsToday: { date: "2026-12-08", count: 2 } } });
    expect(value("shiftsToday")).toBe("0");
  });

  it("says the time, what he's doing and how long it has left in game time", () => {
    const { send, line } = withStats();
    const words = () => line.querySelector(".activity")!.textContent;
    const time = Date.parse("2026-12-09T03:05:00Z");
    send({ ...start, time, mando: { ...start.mando, activity: { action: "workShift", startedAt: time - HOUR, endsAt: time + 80 * MINUTE } } });
    expect(words()).toBe("Wed 14:05 · work shift, 1 h 20 min left");
    send({ ...start, time, mando: { ...start.mando, activity: null } });
    expect(words()).toBe("Wed 14:05 · idle");
  });
});

describe("time left", () => {
  it("is in hours and minutes, rounded up to the minute", () => {
    expect(timeLeft(80 * MINUTE)).toBe("1 h 20 min");
    expect(timeLeft(2 * HOUR)).toBe("2 h");
    expect(timeLeft(45 * MINUTE)).toBe("45 min");
    expect(timeLeft(30 * 1000)).toBe("1 min");
    expect(timeLeft(-MINUTE)).toBe("0 min");
  });
});
