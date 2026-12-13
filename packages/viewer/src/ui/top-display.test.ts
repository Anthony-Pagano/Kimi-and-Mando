// @vitest-environment happy-dom
import type { Clock, Needs, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { Jump, NeedSample, UpdateListener, WorldSource } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { addTopDisplay, needBand, needFeeling } from "./top-display";

const HOUR = 60 * 60 * 1000;
const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));

/** A state from the mock's start, with these needs, at this time. */
function stateWith({
  needs = start.mando.needs,
  time = start.time,
}: { needs?: Partial<Needs>; time?: number } = {}): WorldState {
  return { ...start, time, mando: { ...start.mando, needs: { ...start.mando.needs, ...needs } } };
}

/** A source the test drives. */
function fakeSource() {
  const listeners = new Set<UpdateListener>();
  const source: WorldSource = {
    subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    start() {},
    stop() {},
  };
  const send = (state: WorldState, clock?: Clock, needsBefore?: readonly NeedSample[], jump?: Jump): void => {
    for (const listener of listeners) listener({ state, log: [], ...(clock ? { clock } : {}), ...(needsBefore ? { needsBefore } : {}), ...(jump ? { jump } : {}) });
  };
  return { source, send };
}

/** The display on a page, and a way to send it states. */
function display() {
  const container = document.createElement("div");
  document.body.replaceChildren(container);
  const { source, send } = fakeSource();
  const bubbles = document.createElement("div");
  container.append(bubbles);
  const { at } = addTopDisplay(bubbles, source, VISUALS);
  const need = (name: keyof Needs) => container.querySelector<HTMLElement>(`[data-need="${name}"]`)!;
  const gauge = (name: keyof Needs) => need(name).querySelector("button")!;
  const count = (name: string) => container.querySelector<HTMLElement>(`[data-count="${name}"]`)!;
  /** How many samples the need's graph is drawn through. */
  const points = (name: keyof Needs) => need(name).querySelector("polyline")!.getAttribute("points")!.split(" ").filter(Boolean).length;
  return { bubbles, send, at, need, gauge, count, points };
}

describe("the display along the top", () => {
  it("shows each need as a picture and a bar, with its number on its card", () => {
    const { send, need, gauge } = display();
    send(stateWith({ needs: { hunger: 62.4, cleanliness: 35, energy: 90, boredom: 20 } }));
    expect(need("hunger").querySelector("img")!.getAttribute("src")).toContain("icons/hunger.png");
    expect(need("hunger").querySelector<HTMLElement>(".fill")!.style.width).toBe("62.4%");
    expect(need("hunger").querySelector(".name")!.textContent).toBe("Hunger");
    expect(need("hunger").querySelector(".value")!.textContent).toBe("62");
    expect(gauge("hunger").getAttribute("aria-label")).toBe("Hunger: 62 out of 100");
    expect(gauge("cleanliness").getAttribute("aria-label")).toBe("Cleanliness: 35 out of 100, wants a shower");
  });

  it("turns boredom round into fun, so a full bar is always good", () => {
    const { send, need, gauge } = display();
    send(stateWith({ needs: { hunger: 90, boredom: 10 } }));
    expect(need("boredom").querySelector(".name")!.textContent).toBe("Fun");
    expect(need("boredom").querySelector<HTMLElement>(".fill")!.style.width).toBe("90%");
    expect([...need("boredom").classList]).toEqual(["need", "good"]);
    send(stateWith({ needs: { hunger: 5, boredom: 92 }, time: start.time + HOUR }));
    expect(need("boredom").querySelector<HTMLElement>(".fill")!.style.width).toBe("8%");
    expect([...need("boredom").classList]).toEqual(["need", "bad"]);
    expect(gauge("boredom").getAttribute("aria-label")).toBe("Fun: 8 out of 100, unbearable");
    expect([...need("hunger").classList]).toEqual(["need", "bad"]);
    // His line goes down as he gets bored.
    const heights = need("boredom").querySelector("polyline")!.getAttribute("points")!.split(" ").map((point) => Number(point.split(",")[1]));
    expect(heights[1]).toBeGreaterThan(heights[0]!);
  });

  it("keeps a bar inside its track if a need is ever outside 0 to 100", () => {
    const { send, need } = display();
    send(stateWith({ needs: { hunger: 130, energy: -20 } }));
    expect(need("hunger").querySelector<HTMLElement>(".fill")!.style.width).toBe("100%");
    expect(need("energy").querySelector<HTMLElement>(".fill")!.style.width).toBe("0%");
  });

  it("says on the card how he feels about a need that isn't good, so colour isn't the only sign", () => {
    const { send, need } = display();
    send(stateWith({ needs: { hunger: 30, energy: 10, boredom: 60, cleanliness: 80 } }));
    const feeling = (name: keyof Needs) => need(name).querySelector(".card .feeling")!.textContent;
    expect([feeling("hunger"), feeling("energy"), feeling("boredom"), feeling("cleanliness")]).toEqual(["hungry", "exhausted", "restless", ""]);
  });

  it("opens a need's card with a click, and closes it with another, with Escape, or by going on to something else", () => {
    const { gauge } = display();
    const open = () => gauge("energy").getAttribute("aria-expanded") === "true";
    expect(open()).toBe(false);
    gauge("energy").click();
    expect(open()).toBe(true);
    gauge("energy").click();
    expect(open()).toBe(false);
    gauge("energy").click();
    gauge("energy").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(open()).toBe(false);
    gauge("energy").click();
    gauge("energy").dispatchEvent(new Event("blur"));
    expect(open()).toBe(false);
  });

  it("is under the bubbles, so what they say is never hidden by it", () => {
    const { bubbles, need, count } = display();
    for (const part of [need("hunger"), count("coins")]) {
      expect(part.compareDocumentPosition(bubbles) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("shows his coins and followers, and floats off what changed, but not as the page opens", () => {
    const { send, count } = display();
    const followers = (number: number) => ({ ...start.content, followers: number });
    send({ ...start, coins: 30, content: followers(1200) });
    expect(count("coins").querySelector("img")!.getAttribute("src")).toContain("icons/coin.png");
    expect(count("coins").querySelector(".value")!.textContent).toBe("30");
    expect(count("followers").querySelector(".value")!.textContent).toBe("1,200");
    expect(count("coins").querySelector(".change")).toBeNull();
    send({ ...start, coins: 45, content: followers(1200) });
    expect(count("coins").querySelector(".change")!.textContent).toBe("+15");
    expect(count("followers").querySelector(".change")).toBeNull();
    // The next change takes its place; once it has floated off, it's gone.
    send({ ...start, coins: 37, content: followers(1200) });
    const changes = count("coins").querySelectorAll(".change");
    expect([...changes].map((change) => [change.textContent, change.className])).toEqual([["−8", "change down"]]);
    changes[0]!.dispatchEvent(new Event("animationend"));
    expect(count("coins").querySelector(".change")).toBeNull();
  });

  describe("the rent", () => {
    const clock = (hoursLeft: number): Clock => ({ speed: "realTime", rentDueAt: start.time + hoursLeft * HOUR, week: 1 });
    const part = (rent: HTMLElement, name: string): HTMLElement => rent.querySelector<HTMLElement>(name)!;

    it("shows how much of it he has, how much is missing and how long is left", () => {
      const { send, count } = display();
      send({ ...start, coins: 30 }, clock(112));
      const rent = count("rent");
      expect(rent.querySelector("img")!.getAttribute("src")).toContain("icons/rent.png");
      expect(part(rent, ".name").textContent).toBe("Rent");
      expect(part(rent, ".value").textContent).toBe("30 / 100");
      expect(part(rent, ".fill").style.width).toBe("30%");
      expect(part(rent, ".due").textContent).toBe("70 to go, due in 4 days 16 h");
      expect(rent.classList.contains("warning")).toBe(true);
      expect(rent.querySelector("button")!.getAttribute("aria-label")).toBe("Rent: 30 of 100 coins. 70 to go, due in 4 days 16 h");
    });

    it("turns good once it's covered, with the bar no more than full, and bad if he's short on the last day", () => {
      const { send, count } = display();
      send({ ...start, coins: 130 }, clock(10));
      expect(part(count("rent"), ".value").textContent).toBe("100 / 100");
      expect(part(count("rent"), ".fill").style.width).toBe("100%");
      expect(count("rent").classList.contains("good")).toBe(true);
      send({ ...start, coins: 80 }, clock(10));
      expect(count("rent").classList.contains("bad")).toBe(true);
      expect(count("rent").classList.contains("good")).toBe(false);
    });

    it("counts down with the game time on show, between updates too, and each update begins at its own time", () => {
      const { send, at, count } = display();
      const due = (): string => part(count("rent"), ".due").textContent!;
      // Nothing to show yet.
      at(null);
      send({ ...start, coins: 30 }, clock(1));
      expect(due()).toBe("70 to go, due in 1 h");
      at(start.time + 4 * 60_000);
      expect(due()).toBe("70 to go, due in 56 min");
      // Past the hour, while the world's next step is slow to come.
      at(start.time + HOUR + 60_000);
      expect(due()).toBe("70 to go, due in 0 min");
      // To another moment: its own time, wherever the shown one had got to.
      send({ ...start, coins: 30, time: start.time - HOUR }, clock(1));
      expect(due()).toBe("70 to go, due in 2 h");
      at(start.time - HOUR);
      expect(due()).toBe("70 to go, due in 2 h");
    });

    it("opens a card with what's at stake and how they've done so far", () => {
      const { send, count } = display();
      send({ ...start, record: { weeksSurvived: 7, evictions: 1 } }, clock(112));
      const button = count("rent").querySelector("button")!;
      expect(button.getAttribute("aria-expanded")).toBe("false");
      button.click();
      expect(button.getAttribute("aria-expanded")).toBe("true");
      expect(part(count("rent"), ".stakes").textContent).toMatch(/12am every Monday.*evicted/);
      expect([...count("rent").querySelectorAll(".record")].map((line) => line.textContent)).toEqual(["Weeks survived: 7", "Evictions: 1"]);
      button.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      expect(button.getAttribute("aria-expanded")).toBe("false");
    });

    it("says they're evicted, from that midnight until he has moved out", () => {
      const { send, count } = display();
      const due = (change: Partial<WorldState["mando"]>): string => {
        send({ ...start, coins: 0, mando: { ...start.mando, ...change } }, clock(167));
        return part(count("rent"), ".due").textContent!;
      };
      expect(due({ movingOutPending: true })).toBe("Evicted, moving out next");
      expect(count("rent").classList.contains("bad")).toBe(true);
      expect(count("rent").querySelector("button")!.getAttribute("aria-label")).toBe("Rent: 0 of 100 coins. Evicted, moving out next");
      expect(due({ activity: { action: "movingOut", startedAt: start.time, endsAt: start.time + 4 * HOUR } })).toBe("Evicted, moving out now");
      expect(due({ activity: null })).toBe("100 to go, due in 6 days 23 h");
      expect(count("rent").classList.contains("warning")).toBe(true);
    });
  });

  it("draws each need's line only through the last game day", () => {
    const { send, points } = display();
    send(stateWith({ time: start.time }));
    send(stateWith({ time: start.time + HOUR }));
    expect(points("energy")).toBe(2);
    send(stateWith({ time: start.time + 26 * HOUR }));
    expect(points("energy")).toBe(1);
  });

  it("starts the graphs over when it's told the day before, even an empty one: a new game isn't the old one going on", () => {
    const { send, points } = display();
    send(stateWith({ time: start.time }));
    send(stateWith({ time: start.time + HOUR }));
    // A page that stayed open: the new game starts later than the old one stopped.
    send(stateWith({ time: start.time + 2 * HOUR }), undefined, []);
    expect(points("energy")).toBe(1);
  });

  it("puts the newest sample at the line's right edge and the scale's top at 100", () => {
    const { send, need } = display();
    send(stateWith({ needs: { hunger: 100 } }));
    const [x, y] = need("hunger").querySelector("polyline")!.getAttribute("points")!.split(",").map(Number);
    const { width, dotRadius, ring } = VISUALS.stats.trend;
    expect(x).toBeCloseTo(width - dotRadius - ring);
    expect(y).toBeCloseTo(dotRadius + ring);
  });

  it("draws the day before too, if the source knows it, and else says the graph fills in", () => {
    const { send, need, points } = display();
    const hint = () => need("energy").querySelector<SVGElement>(".hint")!.style.display;
    send(stateWith({ needs: { energy: 40 } }));
    expect(points("energy")).toBe(1);
    expect(hint()).toBe("");
    const opened = display();
    const before = [20, 70].map((energy, i) => ({ at: start.time - (4 - i) * HOUR, needs: { ...start.mando.needs, energy } }));
    opened.send(stateWith({ needs: { energy: 40 } }), undefined, before);
    expect(opened.points("energy")).toBe(3);
    const graph = opened.need("energy").querySelector("svg")!;
    expect(graph.querySelector<SVGElement>(".hint")!.style.display).toBe("none");
    expect(graph.getAttribute("aria-label")).toBe("Energy over the last 4 game hours: between 20 and 70");
    // A live world's second update comes minutes later: still no line to see, so the hint stays.
    send(stateWith({ needs: { energy: 40 }, time: start.time + HOUR / 12 }));
    expect(hint()).toBe("");
    // The colour under the line goes down to the bottom line at both ends.
    const corners = graph.querySelector("polygon")!.getAttribute("points")!.split(" ");
    expect(corners).toHaveLength(5);
    expect(corners[0]!.split(",")[1]).toBe(corners.at(-1)!.split(",")[1]);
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

describe("the display when the visitor goes to another moment", () => {
  const before = [1, 2, 3, 4, 5].map((hoursAgo) => ({ at: start.time - hoursAgo * HOUR, needs: start.mando.needs })).reverse();
  const words = (card: HTMLElement): string[] => [...card.querySelectorAll("svg text")].map((each) => each.textContent!).filter((each) => /[a-z]/.test(each));

  it("just shows the numbers of then: nothing floats off them, there or back", () => {
    const { send, count } = display();
    send({ ...start, coins: 30 });
    send({ ...start, coins: 10 }, undefined, before, { to: "past", turn: null });
    expect(count("coins").querySelector(".value")!.textContent).toBe("10");
    expect(count("coins").querySelector(".change")).toBeNull();
    send({ ...start, coins: 45 }, undefined, before, { to: "now" });
    expect(count("coins").querySelector(".value")!.textContent).toBe("45");
    expect(count("coins").querySelector(".change")).toBeNull();
    send({ ...start, coins: 50 });
    expect(count("coins").querySelector(".change")!.textContent).toBe("+5");
  });

  it("takes away a change still floating off", () => {
    const { send, count } = display();
    send({ ...start, coins: 30 });
    send({ ...start, coins: 45 });
    send({ ...start, coins: 10 }, undefined, before, { to: "past", turn: null });
    expect(count("coins").querySelector(".change")).toBeNull();
  });

  it("says the graphs end then, not now, until the visitor is back", () => {
    const { send, need } = display();
    send(start, undefined, before);
    expect(words(need("hunger"))).toEqual(["Fills in as you watch", "24 h ago", "now"]);
    send(start, undefined, before, { to: "past", turn: null });
    expect(words(need("hunger"))).toEqual(["Nothing kept from before this", "24 h before", "then"]);
    send(start, undefined, before, { to: "now" });
    expect(words(need("hunger"))).toEqual(["Fills in as you watch", "24 h ago", "now"]);
  });
});
