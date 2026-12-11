// @vitest-environment happy-dom
import type { Activity, Needs, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { UpdateListener, WorldSource } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { clockTime } from "./describe";
import { addStatsPanel, needBand, needFeeling, timeLeft } from "./stats-panel";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));

/** A state from the mock's start, with these needs, at this time, doing this. */
function stateWith({
  needs = start.mando.needs,
  time = start.time,
  activity = null,
}: { needs?: Partial<Needs>; time?: number; activity?: Activity | null } = {}): WorldState {
  return { ...start, time, mando: { ...start.mando, needs: { ...start.mando.needs, ...needs }, activity } };
}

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

/** The panel on a page with `?stats`, and a way to send it states. */
function panelWithStats() {
  const container = document.createElement("div");
  const { source, send } = fakeSource();
  addStatsPanel(container, source, new URLSearchParams("?stats"), VISUALS);
  const panel = container.querySelector<HTMLElement>(".stats")!;
  const need = (name: keyof Needs) => panel.querySelector<HTMLElement>(`[data-need="${name}"]`)!;
  const value = (name: string) => panel.querySelector<HTMLElement>(`[data-value="${name}"]`)!.textContent;
  /** How many samples the need's little line is drawn through. */
  const points = (name: keyof Needs) => need(name).querySelector("polyline")!.getAttribute("points")!.split(" ").filter(Boolean).length;
  return { panel, send, need, value, points };
}

describe("Mando's stats panel", () => {
  it("isn't on the page without ?stats", () => {
    const container = document.createElement("div");
    const { source } = fakeSource();
    expect(addStatsPanel(container, source, new URLSearchParams(""), VISUALS)).toBeNull();
    expect(addStatsPanel(container, source, new URLSearchParams("?live&controls"), VISUALS)).toBeNull();
    expect(container.querySelector(".stats")).toBeNull();
  });

  it("is on the page with ?stats", () => {
    const { panel } = panelWithStats();
    expect(panel).not.toBeNull();
  });

  it("shows each need as a labelled bar with its number", () => {
    const { send, need } = panelWithStats();
    send(stateWith({ needs: { hunger: 62.4, cleanliness: 35, energy: 90, boredom: 20 } }));
    expect(need("hunger").querySelector(".name")!.textContent).toBe("Hunger");
    expect(need("hunger").querySelector(".value")!.textContent).toBe("62");
    expect(need("hunger").querySelector<HTMLElement>(".fill")!.style.width).toBe("62.4%");
    expect(need("cleanliness").querySelector(".value")!.textContent).toBe("35");
    expect(need("energy").querySelector<HTMLElement>(".fill")!.style.width).toBe("90%");
  });

  it("shows the other numbers as plain labelled values", () => {
    const { send, value, panel } = panelWithStats();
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
    expect(value("coins")).toBe("91");
    expect(value("followers")).toBe("12");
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
    const labels = [...panel.querySelectorAll("dt")].map((label) => label.textContent);
    expect(labels).toContain("Coins");
    expect(labels).toContain("Kimi's points");
    expect(labels).toContain("Mess");
    expect(labels).toContain("Fridge meals");
  });

  it("leaves out prepped meals when there are none", () => {
    const { send, value } = panelWithStats();
    send({ ...start, apartment: { ...start.apartment, fridge: { meals: 3, preppedMeals: 0 } } });
    expect(value("fridgeMeals")).toBe("3");
  });

  it("titles itself with the apartment's clock", () => {
    const { send, panel } = panelWithStats();
    send(stateWith({ time: Date.parse("2026-12-09T03:05:00Z") }));
    expect(panel.querySelector("h2")!.textContent).toBe("Mando · Wed 14:05");
    expect(clockTime(Date.parse("2026-12-09T03:05:00Z"), VISUALS.history.timeZone)).toBe("Wed 14:05");
  });

  it("keeps a bar inside its track if a need is ever outside 0 to 100", () => {
    const { send, need } = panelWithStats();
    send(stateWith({ needs: { hunger: 130, energy: -20 } }));
    expect(need("hunger").querySelector<HTMLElement>(".fill")!.style.width).toBe("100%");
    expect(need("energy").querySelector<HTMLElement>(".fill")!.style.width).toBe("0%");
  });

  it("counts shifts from an earlier day as none today", () => {
    const { send, value } = panelWithStats();
    send({ ...start, mando: { ...start.mando, shiftsToday: { date: "2026-12-08", count: 2 } } });
    expect(value("shiftsToday")).toBe("0");
  });

  it("says boredom is the other way round, and colours a high boredom as bad", () => {
    const { send, need } = panelWithStats();
    expect(need("boredom").querySelector(".name")!.textContent).toBe("Boredom (high = bad)");
    // High hunger is good; high boredom is bad.
    send(stateWith({ needs: { hunger: 90, boredom: 90 } }));
    expect(need("hunger").classList.contains("good")).toBe(true);
    expect(need("boredom").classList.contains("bad")).toBe(true);
    // And the other way round.
    send(stateWith({ needs: { hunger: 5, boredom: 5 }, time: start.time + MINUTE }));
    expect(need("hunger").classList.contains("bad")).toBe(true);
    expect(need("boredom").classList.contains("good")).toBe(true);
    expect(need("boredom").classList.contains("bad")).toBe(false);
  });

  it("names the feeling beside a need that isn't good, so colour isn't the only sign", () => {
    const { send, need } = panelWithStats();
    send(stateWith({ needs: { hunger: 30, energy: 10, boredom: 60, cleanliness: 80 } }));
    expect(need("hunger").querySelector(".feeling")!.textContent).toBe("hungry");
    expect(need("energy").querySelector(".feeling")!.textContent).toBe("exhausted");
    expect(need("boredom").querySelector(".feeling")!.textContent).toBe("restless");
    expect(need("cleanliness").querySelector(".feeling")!.textContent).toBe("");
  });

  it("calls boredom unbearable above 90, still coloured as bad", () => {
    const { send, need } = panelWithStats();
    send(stateWith({ needs: { boredom: 90.1 } }));
    expect(need("boredom").querySelector(".feeling")!.textContent).toBe("unbearable");
    expect(need("boredom").classList.contains("bad")).toBe(true);
  });

  it("follows every new state", () => {
    const { send, need, value, points } = panelWithStats();
    send(stateWith({ needs: { hunger: 80 } }));
    send({ ...stateWith({ needs: { hunger: 40 }, time: start.time + HOUR }), coins: 5 });
    expect(need("hunger").querySelector(".value")!.textContent).toBe("40");
    expect(value("coins")).toBe("5");
    expect(points("hunger")).toBe(2);
  });

  it("draws each need's line only through the last game day", () => {
    const { send, points } = panelWithStats();
    send(stateWith({ time: start.time }));
    send(stateWith({ time: start.time + HOUR }));
    expect(points("energy")).toBe(2);
    send(stateWith({ time: start.time + 26 * HOUR }));
    expect(points("energy")).toBe(1);
  });

  it("puts the newest sample at the line's right edge and the scale's top at 100", () => {
    const { send, need } = panelWithStats();
    send(stateWith({ needs: { hunger: 100 } }));
    const [x, y] = need("hunger").querySelector("polyline")!.getAttribute("points")!.split(",").map(Number);
    const { width, dotRadius } = VISUALS.stats.trend;
    expect(x).toBeCloseTo(width - dotRadius);
    expect(y).toBeCloseTo(dotRadius);
  });

  it("shows what he's doing and how long it has left in game time", () => {
    const { send, panel } = panelWithStats();
    const activity = panel.querySelector(".activity")!;
    send(stateWith({ activity: { action: "workShift", startedAt: start.time - HOUR, endsAt: start.time + 80 * MINUTE } }));
    expect(activity.textContent).toBe("Work shift · 1 h 20 min left");
    send(stateWith({ activity: null, time: start.time + MINUTE }));
    expect(activity.textContent).toBe("Idle");
  });
});

describe("a need's band", () => {
  it("follows the design's thresholds, which are strict", () => {
    expect(needBand("hunger", 40, VISUALS)).toBe("good");
    expect(needBand("hunger", 39.9, VISUALS)).toBe("warning");
    expect(needBand("hunger", 14.9, VISUALS)).toBe("bad");
    expect(needBand("cleanliness", 0, VISUALS)).toBe("warning");
    expect(needBand("boredom", 50, VISUALS)).toBe("good");
    expect(needBand("boredom", 50.1, VISUALS)).toBe("warning");
    expect(needBand("boredom", 75.1, VISUALS)).toBe("bad");
    expect(needBand("boredom", 90.1, VISUALS)).toBe("bad");
  });

  it("has a word for each band past good, and boredom a third above 90", () => {
    expect(needFeeling("hunger", 60, VISUALS)).toBe("");
    expect(needFeeling("hunger", 30, VISUALS)).toBe("hungry");
    expect(needFeeling("hunger", 10, VISUALS)).toBe("starving");
    expect(needFeeling("boredom", 90, VISUALS)).toBe("resists work");
    expect(needFeeling("boredom", 90.1, VISUALS)).toBe("unbearable");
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
