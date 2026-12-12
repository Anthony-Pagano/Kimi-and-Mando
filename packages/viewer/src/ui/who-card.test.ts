// @vitest-environment happy-dom
// The who's-who card: there on a first visit, gone for good once it's
// closed, and back when someone asks. Where it sits is checked against
// where the characters can be on the screen.

import { Vector3 } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { liftFor } from "../characters/mando-clips";
import { VISUALS, type Spot } from "../config/visuals";
import { createStage } from "../scene/create-stage";
import { fitCamera } from "../scene/fit-camera";
import { addWhoCard, WHO } from "./who-card";

/** What the browser remembers, for one test. */
function pretendStorage(): Storage {
  const kept = new Map<string, string>();
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) } as Storage;
}

let storage: () => Storage;
let historyOpen: boolean;
beforeEach(() => {
  const kept = pretendStorage();
  storage = () => kept;
  historyOpen = false;
});
/** Opens the page (again): a page of its own each time, so no earlier card hears the keys. */
function visit() {
  document.body.innerHTML = "";
  const container = document.createElement("div");
  document.body.append(container);
  const stop = addWhoCard(container, { visuals: VISUALS, storage, covered: () => historyOpen });
  const card = container.querySelector<HTMLElement>(".who-card")!;
  const reopen = container.querySelector<HTMLButtonElement>(".who-button")!;
  const close = card.querySelector<HTMLButtonElement>("button")!;
  return { card, reopen, close, stop };
}
const escape = (): void => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

describe("the who's-who card", () => {
  it("says on a first visit who they are, and that both are AIs", () => {
    const { card, reopen, stop } = visit();
    expect(card.hidden).toBe(false);
    expect(reopen.hidden).toBe(true);
    const people = [...card.querySelectorAll("li")];
    expect(people.map((each) => each.querySelector("h3")!.textContent)).toEqual(["Mando", "Kimi"]);
    expect(people.map((each) => each.querySelector("p")!.textContent)).toEqual([WHO.mando, WHO.kimi]);
    for (const each of people) expect(each.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
    expect(card.textContent).toMatch(/Both are AIs/);
    // And what it's all about.
    expect(card.querySelector(".goal")!.textContent).toMatch(new RegExp(`${VISUALS.stats.rent.coins} coins of rent.*Monday.*eviction`));
    stop();
  });

  it("closes with its button or Escape, and doesn't come back on the next visit", () => {
    for (const how of ["button", "Escape"]) {
      const kept = pretendStorage();
      storage = () => kept;
      const first = visit();
      if (how === "button") first.close.click();
      else escape();
      expect(first.card.hidden, how).toBe(true);
      first.stop();
      const second = visit();
      expect(second.card.hidden, how).toBe(true);
      expect(second.reopen.hidden, how).toBe(false);
      second.stop();
    }
  });

  it("comes back for as long as nobody has closed it", () => {
    visit().stop();
    const { card, stop } = visit();
    expect(card.hidden).toBe(false);
    stop();
  });

  it("opens again from its small button, as often as someone likes", () => {
    const { card, reopen, close, stop } = visit();
    for (let time = 0; time < 2; time++) {
      close.click();
      expect(reopen.hidden).toBe(false);
      reopen.click();
      expect(card.hidden).toBe(false);
      expect(reopen.hidden).toBe(true);
    }
    stop();
  });

  it("works with storage blocked: it just comes back next time", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); } } as unknown as Storage;
    for (const how of [() => { throw new Error("blocked"); }, () => blocked]) {
      storage = how;
      const { card, close, stop } = visit();
      expect(card.hidden).toBe(false);
      close.click();
      expect(card.hidden).toBe(true);
      stop();
    }
  });

  it("can be used by keyboard: the way out has the focus, and closing hands it to the way back", () => {
    const { card, reopen, close, stop } = visit();
    expect(document.activeElement).toBe(close);
    close.click();
    expect(document.activeElement).toBe(reopen);
    reopen.click();
    expect(document.activeElement).toBe(close);
    // Someone who has gone on to something else keeps their place.
    const other = document.createElement("button");
    document.body.append(other);
    other.focus();
    escape();
    expect(card.hidden).toBe(true);
    expect(document.activeElement).toBe(other);
    stop();
  });

  it("shows the focus as a ring only to someone who uses the keyboard", () => {
    const { reopen, close, stop } = visit();
    const click = (button: HTMLElement, detail: number): void => void button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail }));
    expect(close.classList.contains("quiet")).toBe(true);
    click(close, 1);
    expect(document.activeElement).toBe(reopen);
    expect(reopen.classList.contains("quiet")).toBe(true);
    // Any key, and the ring is there. Enter on a button counts as a click too, with no `detail`.
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(reopen.classList.contains("quiet")).toBe(false);
    click(reopen, 0);
    expect(close.classList.contains("quiet")).toBe(false);
    stop();
  });

  it("tells a screen reader what it is, what it says and what its buttons do", () => {
    const { card, reopen, close, stop } = visit();
    expect(card.getAttribute("role")).toBe("dialog");
    expect(document.getElementById(card.getAttribute("aria-labelledby")!)!.textContent).toBe("Who's who");
    const words = card.getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)!.textContent);
    expect(words.join(" ")).toContain(WHO.kimi);
    expect(words.join(" ")).toContain("Both are AIs");
    expect(close.textContent).toBe("Got it");
    // The words may have to scroll; the way out never does.
    expect(document.getElementById("who-words")!.contains(close)).toBe(false);
    expect(reopen.textContent).toBe("Who's who");
    expect(reopen.getAttribute("aria-haspopup")).toBe("dialog");
    stop();
  });

  it("leaves Escape to the history while that's open over it", () => {
    const { card, stop } = visit();
    historyOpen = true;
    escape();
    expect(card.hidden).toBe(false);
    historyOpen = false;
    escape();
    expect(card.hidden).toBe(true);
    stop();
  });
});

describe("where the card sits", () => {
  const { whoCard, characters, apartment } = VISUALS;
  const { mando } = characters;
  const neck = mando.model.children!.find((piece) => piece.name === "head")!.pivot[1];

  /** The box on the screen that he and Kimi (beside his head) take up at a spot, with room to spare. */
  function boxAt(spot: Spot, width: number, height: number) {
    const { camera } = createStage(VISUALS);
    fitCamera(camera, width, height, VISUALS);
    camera.updateMatrixWorld(true);
    const floor = apartment.floorThickness + liftFor(spot.pose, spot.seat ?? 0, VISUALS);
    const reach = 0.6;
    const points = [0, neck + mando.headMiddle + reach].flatMap((up) =>
      [-reach, reach].flatMap((dx) => [-reach, reach].map((dz) => new Vector3(spot.at[0] + dx, floor + up, spot.at[1] + dz).project(camera))),
    );
    const xs = points.map(({ x }) => ((x + 1) / 2) * width);
    const ys = points.map(({ y }) => ((1 - y) / 2) * height);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  }

  it("is over nobody, wherever they are, at 1440 by 810 and on a phone, and leaves the top strip alone", () => {
    const { edge, width, tallest, overCloser } = whoCard;
    const places = [
      { window: [1440, 810], card: { left: edge, right: edge + width, top: 810 - edge - tallest.beside, bottom: 810 - edge } },
      { window: [390, 844], card: { left: edge, right: 390 - edge, top: 844 - overCloser - tallest.below, bottom: 844 - overCloser } },
      // A shorter phone, with the browser's own bars.
      { window: [390, 780], card: { left: edge, right: 390 - edge, top: 780 - overCloser - tallest.below, bottom: 780 - overCloser } },
    ] as const;
    for (const { window: [across, down], card } of places) {
      expect(card.top).toBeGreaterThanOrEqual(90);
      // And just outside the front door, where he goes when he leaves.
      const everywhere = { ...characters.spots, outside: { at: characters.walking.outside, facing: 0, pose: "stand", room: "livingArea" } as Spot };
      for (const [name, spot] of Object.entries(everywhere)) {
        const box = boxAt(spot, across, down);
        const apart = box.right < card.left || box.left > card.right || box.bottom < card.top || box.top > card.bottom;
        expect(apart, `${name} at ${across} by ${down}: ${JSON.stringify(box)} under ${JSON.stringify(card)}`).toBe(true);
      }
    }
  });
});
