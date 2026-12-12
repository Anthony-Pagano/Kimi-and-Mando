// @vitest-environment happy-dom
// The slider back through the last game day, with a real recorder behind it.

import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { LogEntry, UpdateListener, WorldUpdate } from "../data/feed";
import { createLookBack } from "../data/look-back";
import { mockStartState } from "../data/mock-script";
import { createLookBackBar } from "./look-back-bar";
import { event, kimiTurn, mandoTurn } from "./test-entries";

// Midnight in Sydney at the start of Wednesday 9 December.
const midnight = Date.parse("2026-12-09T00:00:00+11:00");
const MIN = 60_000;
const HOUR = 60 * MIN;
const base = mockStartState(midnight);
const world = (time: number, change: Partial<WorldState> = {}): WorldState => ({ ...base, time, ...change });

function setUp() {
  const listeners = new Set<UpdateListener>();
  const send = (update: WorldUpdate): void => listeners.forEach((listener) => listener(update));
  const source = createLookBack({ subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)), start: () => {}, stop: () => {} }, { hours: VISUALS.lookBack.hours, historyLimit: 500 });
  // The next frame comes when the test says so.
  const waiting: (() => void)[] = [];
  const { element } = createLookBackBar(source, VISUALS, (go) => void waiting.push(go));
  document.body.replaceChildren(element);
  const find = <T extends HTMLElement>(selector: string): T => element.querySelector<T>(selector)!;
  const slider = find<HTMLInputElement>("input[type=range]");
  return {
    element,
    source,
    send,
    slider,
    back: find<HTMLButtonElement>(".earlier"),
    on: find<HTMLButtonElement>(".later"),
    toLive: find<HTMLButtonElement>(".to-live"),
    /** The row over the slider, or null while it's away. */
    caption: () => (find(".looking-back").hidden ? null : find(".looking-back p").textContent),
    slideTo(step: number) {
      slider.value = String(step);
      slider.dispatchEvent(new Event("input"));
      waiting.splice(0).forEach((go) => go());
    },
    /** Slides without a frame in between. */
    drag(step: number) {
      slider.value = String(step);
      slider.dispatchEvent(new Event("input"));
    },
    frame: () => waiting.splice(0).forEach((go) => go()),
    marks: () => [...element.querySelectorAll<HTMLElement>(".marks span")].map((mark) => [mark.className, mark.style.left]),
    ends: () => [find(".from").textContent, find(".to").textContent],
  };
}

const cooking = (at: number): LogEntry => mandoTurn(at, "Two followers.", "She's going to love this", "aloud", { action: "cookMeal" });
const tidying = (at: number): LogEntry => kimiTurn(at, "Socks. Everywhere.", "", null, { action: "tidyApartment" });

/** 18:00 to 19:00 on Wednesday, every 5 minutes: at 18:10 he cooks and she tidies, at 18:40 he sleeps. */
function evening() {
  const bar = setUp();
  const from = midnight + 18 * HOUR;
  for (let minutes = 0; minutes <= 60; minutes += 5) {
    const time = from + minutes * MIN;
    const log = minutes === 10 ? [cooking(time), tidying(time)] : minutes === 40 ? [mandoTurn(time, "Bed.", "", null, { action: "sleep" })] : [];
    const activity = minutes < 10 ? null : minutes < 40 ? ({ action: "cookMeal", startedAt: from + 10 * MIN, endsAt: from + 40 * MIN } as const) : ({ action: "sleep", startedAt: from + 40 * MIN, endsAt: from + 400 * MIN } as const);
    bar.send({ state: world(time, { mando: { ...base.mando, activity } }), log, pace: 1 });
  }
  return { ...bar, from };
}

describe("the slider, watching live", () => {
  it("is at now, and says nothing about the past", () => {
    const { slider, on, back, caption, source, ends } = evening();
    expect(source.at).toBeNull();
    expect([slider.min, slider.max, slider.value]).toEqual(["0", "12", "12"]);
    expect(slider.getAttribute("aria-valuetext")).toBe("Now");
    expect(caption()).toBeNull();
    expect([back.disabled, on.disabled]).toEqual([false, true]);
    expect(ends()[1]).toBe("now");
  });

  it("stays at now as the world goes on", () => {
    const { slider, send, from } = evening();
    send({ state: world(from + 65 * MIN), log: [], pace: 1 });
    expect([slider.max, slider.value]).toEqual(["13", "13"]);
  });

  it("is off until there's something to go back to, and says so", () => {
    const { slider, back, on, element, send } = setUp();
    for (const _ of [0, 1]) {
      expect([slider.disabled, back.disabled, on.disabled]).toEqual([true, true, true]);
      expect(element.querySelector(".from")!.textContent).toBe("Fills in as you watch");
      send({ state: world(midnight), log: [], pace: 1 });
    }
    send({ state: world(midnight + 5 * MIN), log: [], pace: 1 });
    expect(slider.disabled).toBe(false);
  });

  it("can't step back while nobody has done anything", () => {
    const { back, send } = setUp();
    send({ state: world(midnight), log: [] });
    send({ state: world(midnight + 5 * MIN), log: [] });
    expect(back.disabled).toBe(true);
  });
});

describe("going back", () => {
  it("by sliding shows that moment, and says when it is and what he was doing", () => {
    const { slideTo, source, from, caption, slider } = evening();
    slideTo(4);
    expect(source.at).toBe(from + 20 * MIN);
    expect(caption()).toBe("Looking back · Wed 18:20 · Mando is cooking");
    expect(slider.getAttribute("aria-valuetext")).toBe("Wed 18:20, Mando is cooking");
    slideTo(0);
    expect(caption()).toBe("Looking back · Wed 18:00 · Mando is doing nothing");
  });

  it("all the way to the right again is now", () => {
    const { slideTo, source, caption } = evening();
    slideTo(4);
    slideTo(12);
    expect(source.at).toBeNull();
    expect(caption()).toBeNull();
  });

  it("by stepping goes from one thing to the next, each with what was said, or else thought", () => {
    const { back, on, caption, source, from } = evening();
    back.click();
    expect(caption()).toBe("Looking back · Wed 18:40 · Mando is asleep · “Bed.”");
    back.click();
    expect(caption()).toBe("Looking back · Wed 18:10 · Kimi is tidying up · “Socks. Everywhere.”");
    // The same moment, but his turn.
    back.click();
    expect(caption()).toBe("Looking back · Wed 18:10 · Mando is cooking · “She's going to love this”");
    expect(source.at).toBe(from + 10 * MIN);
    expect(back.disabled).toBe(true);
    on.click();
    expect(caption()).toContain("Kimi is tidying up");
    on.click();
    expect(caption()).toContain("Mando is asleep");
    // After the last one comes now.
    on.click();
    expect(source.at).toBeNull();
  });

  it("by stepping goes on from wherever it was slid to", () => {
    const { slideTo, back, on, caption } = evening();
    slideTo(4);
    on.click();
    expect(caption()).toContain("18:40");
    slideTo(4);
    back.click();
    expect(caption()).toContain("Kimi is tidying up");
    // Slid right onto a moment: that's the last thing that happened in it.
    slideTo(2);
    expect(caption()).toContain("Kimi is tidying up");
    back.click();
    expect(caption()).toContain("Mando is cooking");
  });

  it("shows the words of the one it stepped to on the page too", () => {
    const { back, source } = evening();
    let shown: WorldUpdate | null = null;
    source.subscribe((update) => (shown = update));
    for (let step = 0; step < 3; step++) back.click();
    expect(shown!.jump).toMatchObject({ to: "past", turn: { who: "mando", response: { action: "cookMeal" } } });
  });

  it("stays at its moment while the world goes on, and leaves the focus alone", () => {
    const { slideTo, slider, send, from, caption, on } = evening();
    slideTo(4);
    on.focus();
    const before = caption();
    send({ state: world(from + 65 * MIN), log: [cooking(from + 65 * MIN)], pace: 1 });
    expect([slider.max, slider.value]).toEqual(["13", "4"]);
    expect(caption()).toBe(before);
    expect(document.activeElement).toBe(on);
  });

  it("keeps what it says when that moment is more than a day ago by now", () => {
    const { slideTo, slider, send, from, caption } = evening();
    slideTo(4);
    const before = caption();
    for (let hours = 2; hours <= 26; hours++) send({ state: world(from + hours * HOUR), log: [], pace: 1 });
    expect(slider.value).toBe("0");
    expect(caption()).toBe(before);
  });
});

describe("dragging", () => {
  it("goes somewhere once a frame at most, and then to where the thumb is by then", () => {
    const { drag, frame, source, from } = evening();
    let jumps = 0;
    source.subscribe(({ jump }) => void (jump && jumps++));
    for (const step of [10, 9, 7, 4]) drag(step);
    expect(jumps).toBe(0);
    frame();
    expect(jumps).toBe(1);
    expect(source.at).toBe(from + 20 * MIN);
  });

  it("still gets there if the world goes on before the frame", () => {
    const { drag, frame, send, source, from, slider } = evening();
    drag(4);
    send({ state: world(from + 65 * MIN), log: [], pace: 1 });
    expect(slider.value).toBe("4");
    frame();
    expect(source.at).toBe(from + 20 * MIN);
  });

  it("is over if the visitor goes back to live first", () => {
    const { slideTo, drag, frame, toLive, source } = evening();
    slideTo(4);
    drag(6);
    toLive.click();
    frame();
    expect(source.at).toBeNull();
  });
});

describe("what a screen reader is told", () => {
  it("comes from the slider as it slides, and from the caption for the buttons: never both", () => {
    const { element, slideTo, back } = evening();
    const caption = element.querySelector(".looking-back p")!;
    slideTo(4);
    expect(caption.getAttribute("aria-live")).toBe("off");
    back.click();
    expect(caption.getAttribute("aria-live")).toBe("polite");
  });
});

describe("back to live", () => {
  it("is one click away the whole time, and leaves the slider in hand", () => {
    const { slideTo, toLive, source, caption, slider } = evening();
    slideTo(4);
    toLive.click();
    expect(source.at).toBeNull();
    expect(caption()).toBeNull();
    expect(document.activeElement).toBe(slider);
  });

  it("by the last ▶, or the first ◀ of the day, leaves the slider in hand too: that button is off now", () => {
    const { back, on, slider } = evening();
    back.focus();
    for (let step = 0; step < 3; step++) back.click();
    expect(back.disabled).toBe(true);
    expect(document.activeElement).toBe(slider);
    on.focus();
    for (let step = 0; step < 3; step++) on.click();
    expect(on.disabled).toBe(true);
    expect(document.activeElement).toBe(slider);
  });

  it("by itself hands over the focus too, if it was on that button", () => {
    const { slideTo, send, toLive, slider, from } = evening();
    slideTo(4);
    toLive.focus();
    send({ state: world(midnight), log: [], backlog: [], past: [{ state: world(midnight - HOUR), log: [] }], pace: 1 });
    expect(from).toBeGreaterThan(midnight);
    expect(document.activeElement).toBe(slider);
  });

  it("happens by itself with a new game", () => {
    const { slideTo, send, caption, marks } = evening();
    slideTo(4);
    send({ state: world(midnight), log: [], backlog: [], pace: 1 });
    expect(caption()).toBeNull();
    expect(marks()).toEqual([]);
  });
});

describe("the track", () => {
  it("has a mark for everything they did, in their own colour, where it happened", () => {
    const { marks, send, from } = evening();
    const share = (step: number, last: number): string => `${(100 * step) / last}%`;
    expect(marks()).toEqual([["mando", share(2, 12)], ["kimi", share(2, 12)], ["mando", share(8, 12)]]);
    const time = from + 65 * MIN;
    send({ state: world(time), log: [event({ type: "rentPaid", at: time, rent: 100, coinsLeft: 5 })], pace: 1 });
    expect(marks().at(-1)).toEqual(["rent", "100%"]);
    expect(marks()[0]).toEqual(["mando", share(2, 13)]);
  });

  it("says how far back it goes: since when, until it's a whole day", () => {
    const { ends, send, from } = evening();
    expect(ends()).toEqual(["Wed 18:00", "now"]);
    for (let hours = 2; hours <= 24; hours++) send({ state: world(from + hours * HOUR), log: [], pace: 1 });
    expect(ends()).toEqual(["24 h ago", "now"]);
  });
});
