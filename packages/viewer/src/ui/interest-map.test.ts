// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import { drawMap } from "./interest-map";
import { manyTopics, mapOf, topic } from "./test-interests";

const hobby = { since: 0, level: 3, levelName: "Into it", points: 200, nextAt: 400 };
const rating = { at: 0, score: 8, reason: "" };
const LOCKS = topic("lock picking", { status: "interest", hobby, ratings: Array(9).fill(rating) });
const KEYS = topic("old keys", { from: "lock picking", status: "interest" });
const SAFES = topic("safes", { from: "old keys" });
const TAX = topic("tax", { status: "faded" });

const open = vi.fn<(name: string) => void>();
let map: HTMLElement;
const rows = (): HTMLButtonElement[] => [...map.querySelectorAll<HTMLButtonElement>(".topic")];
const row = (name: string): HTMLButtonElement => rows().find((button) => button.dataset.topic === name)!;
beforeEach(() => {
  open.mockClear();
  map = drawMap(mapOf(LOCKS, KEYS, SAFES, TAX), 340, VISUALS, open);
  document.body.replaceChildren(map);
});

describe("the map", () => {
  it("has every topic with its name and how he stands with it, also for a screen reader", () => {
    expect(rows().map((button) => button.querySelector(".name")!.textContent)).toEqual(["lock picking", "old keys", "safes", "tax"]);
    expect(row("lock picking").className).toBe("topic hobby");
    expect(row("lock picking").querySelector(".standing")!.textContent).toBe("Hobby · Into it");
    expect(row("tax").querySelector(".standing")!.textContent).toBe("Faded");
    expect(row("lock picking").getAttribute("aria-label")).toBe("lock picking: hobby, level 3, looked up 9 times");
    expect(row("old keys").getAttribute("aria-label")).toBe("old keys: interest, looked up once, grew out of lock picking");
    expect(rows().map((button) => button.getAttribute("aria-level"))).toEqual(["1", "2", "3", "1"]);
  });

  it("gives what he looked up more a bigger dot, and only a hobby a badge with its level", () => {
    const size = (name: string) => parseFloat(row(name).querySelector<HTMLElement>(".dot")!.style.width);
    expect(size("lock picking")).toBeGreaterThan(size("old keys"));
    expect(rows().map((button) => button.querySelector(".badge")?.textContent)).toEqual(["3", undefined, undefined, undefined]);
  });

  it("says what the colours are, and how many there are of each", () => {
    expect([...map.querySelectorAll(".key li")].map((item) => item.textContent)).toEqual(["Hobby 1", "Interest 1", "Faded 1", "Dropped 0", "Meh 1"]);
  });

  it("opens a topic with a click", () => {
    row("old keys").click();
    expect(open).toHaveBeenCalledExactlyOnceWith("old keys");
  });

  it("takes one stop of the Tab key, and the arrows from there", () => {
    const stops = () => rows().filter((button) => button.tabIndex === 0).map((button) => button.dataset.topic);
    const press = (key: string) => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    const at = () => (document.activeElement as HTMLElement).dataset.topic;
    expect(stops()).toEqual(["lock picking"]);
    rows()[0]!.focus();
    const went = ["ArrowDown", "ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft", "ArrowUp", "End", "ArrowDown", "ArrowLeft", "Home"].map((key) => (press(key), at()));
    expect(went).toEqual(["old keys", "safes", "safes", "old keys", "lock picking", "lock picking", "tax", "tax", "tax", "lock picking"]);
    press("End");
    expect(stops()).toEqual(["tax"]);
  });

  it("puts names in as plain text", () => {
    map = drawMap(mapOf(topic("<img src=x onerror=alert(1)>")), 340, VISUALS, open);
    expect(map.querySelector("img")).toBeNull();
    expect(map.querySelector(".name")!.textContent).toBe("<img src=x onerror=alert(1)>");
  });

  it("can do 300, and says so if there's nothing yet", () => {
    expect(drawMap(mapOf(...manyTopics(300)), 340, VISUALS, open).querySelectorAll(".topic")).toHaveLength(300);
    const none = drawMap(mapOf(), 340, VISUALS, open);
    expect(none.textContent).toBe("He hasn't looked anything up yet. Come back in a day or so.");
  });
});
