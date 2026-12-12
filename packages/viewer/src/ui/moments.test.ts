// @vitest-environment happy-dom
// The banner when the rent is taken: the event's own words and figures, only
// for what comes in live, one at a time, and gone after a while.

import type { WorldEvent } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import type { LogEntry, UpdateListener, WorldSource } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { addMoments, createMoments, momentIn } from "./moments";

const at = Date.parse(VISUALS.mock.firstRentDue);
const entry = (event: WorldEvent): LogEntry => ({ kind: "event", event });
const paid = entry({ type: "rentPaid", at, rent: 100, coinsLeft: 12 });
const evicted = (coinsTaken: number, followersLost: number): LogEntry => entry({ type: "evicted", at, coinsTaken, followersLost });
const shown = (element: HTMLElement): string => [...element.querySelectorAll("p")].map((line) => line.textContent).join(" ");

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("the banner when the rent is taken", () => {
  it("says what the event says, and leaves out what there was none of", () => {
    const says = (event: LogEntry): string => `${momentIn([event])!.title} ${momentIn([event])!.text}`;
    expect(says(paid)).toBe("Rent paid. One more week.");
    expect(says(evicted(91, 21))).toBe("Evicted. 91 coins and 21 followers gone.");
    expect(says(evicted(1, 1))).toBe("Evicted. 1 coin and 1 follower gone.");
    expect(says(evicted(0, 1234))).toBe("Evicted. 1,234 followers gone.");
    expect(momentIn([evicted(0, 0)])!.text).toBe("");
  });

  it("is there for nothing else", () => {
    expect(momentIn([])).toBeNull();
    expect(momentIn([entry({ type: "actionStarted", at, action: "movingOut", minutes: 240 })])).toBeNull();
  });

  it("says it's a new apartment once he has moved out, and only for a short while, for the home is dark behind it", () => {
    const { element, show } = createMoments(VISUALS);
    show([entry({ type: "actionFinished", at, action: "cookMeal" })]);
    expect(element.children).toHaveLength(0);
    show([evicted(91, 21)]);
    show([entry({ type: "actionFinished", at, action: "movingOut" })]);
    expect(shown(element)).toBe("A new apartment");
    expect(element.firstElementChild!.classList.contains("moved")).toBe(true);
    vi.advanceTimersByTime(VISUALS.moments.dark.seconds * 1000);
    expect(element.children).toHaveLength(0);
  });

  it("stays a few seconds, and the newest takes the place of the last, with all its time", () => {
    const { element, show } = createMoments(VISUALS);
    const half = (VISUALS.moments.seconds * 1000) / 2;
    show([paid]);
    vi.advanceTimersByTime(half + 1);
    show([evicted(91, 21)]);
    expect(element.children).toHaveLength(1);
    expect(shown(element)).toBe("Evicted. 91 coins and 21 followers gone.");
    vi.advanceTimersByTime(half + 1);
    // Updates that say nothing about the rent leave it alone.
    show([]);
    expect(shown(element)).toMatch(/^Evicted/);
    vi.advanceTimersByTime(half);
    expect(element.children).toHaveLength(0);
  });

  it("comes only from what happens live, into a part of the page that screen readers listen to all the time", () => {
    const listeners: UpdateListener[] = [];
    const source = { subscribe: (listener) => (listeners.push(listener), () => {}), start() {}, stop() {} } satisfies WorldSource;
    const page = document.createElement("div");
    const [picture, bubbles] = [document.createElement("canvas"), document.createElement("div")];
    page.append(picture, bubbles);
    const { element } = addMoments(picture, source, VISUALS);
    const state = mockStartState(at);
    expect(element.getAttribute("role")).toBe("status");
    // Over the home, and under what they say.
    expect([element.previousSibling, element.nextSibling]).toEqual([picture, bubbles]);
    listeners[0]!({ state, log: [], backlog: [evicted(91, 21)] });
    expect(element.children).toHaveLength(0);
    listeners[0]!({ state, log: [paid] });
    expect(shown(element)).toBe("Rent paid. One more week.");
    // Connected again, or gone to another moment: what was on goes.
    listeners[0]!({ state, log: [], backlog: [paid] });
    expect(element.children).toHaveLength(0);
  });
});
