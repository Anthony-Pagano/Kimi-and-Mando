// @vitest-environment happy-dom
import type { InterestMap } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import { createMapButton } from "./map-button";
import { createMapPanel, type MapPanel } from "./map-panel";
import { mapOf, topic } from "./test-interests";

const MAP = mapOf(topic("locks"), topic("old keys", { from: "locks" }));
const MINUTE = 60 * 1000;

let clock = 0;
let load = vi.fn<() => Promise<InterestMap>>();
let panel: MapPanel;
let button: HTMLButtonElement;
beforeEach(() => {
  clock = 0;
  load = vi.fn(async () => MAP);
  panel = createMapPanel({ load: () => load(), visuals: VISUALS, now: () => clock });
  button = createMapButton(panel, document);
  document.body.replaceChildren(panel.element, button);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const $ = <E extends HTMLElement>(selector: string) => panel.element.querySelector<E>(selector);
const note = () => $(".note")?.textContent;
const row = (name: string) => $(`[data-topic="${name}"]`)!;
const title = () => $("h2")!.textContent;
const opened = async (): Promise<void> => {
  button.click();
  await vi.waitFor(() => expect($(".tree")).not.toBeNull());
};

describe("opening the map", () => {
  it("fetches nothing and has nothing on the page until then", async () => {
    expect(load).not.toHaveBeenCalled();
    expect(panel.isOpen).toBe(false);
    expect($(".sheet")!.childElementCount).toBe(0);
    await opened();
    expect(panel.isOpen).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
    expect(title()).toBe("What Mando is into");
  });

  it("says it's being fetched until it's there", async () => {
    let give!: (map: InterestMap) => void;
    load.mockReturnValue(new Promise((resolve) => (give = resolve)));
    button.click();
    expect(note()).toBe("Getting the map…");
    give(MAP);
    await vi.waitFor(() => expect($(".tree")).not.toBeNull());
    expect(note()).toBeUndefined();
  });

  it("says when it couldn't be fetched, and tries again when asked", async () => {
    load.mockRejectedValueOnce(new Error("no"));
    button.click();
    await vi.waitFor(() => expect(note()).toBe("The map couldn't be fetched."));
    $(".again")!.click();
    await vi.waitFor(() => expect($(".tree")).not.toBeNull());
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("says when there's nothing on it yet", async () => {
    load.mockResolvedValue(mapOf());
    button.click();
    await vi.waitFor(() => expect(note()).toMatch(/^He hasn't looked anything up yet/));
  });

  it("asks again only once its answer is old, and never twice at the same time", async () => {
    await opened();
    panel.close();
    clock += VISUALS.map.keepMinutes * MINUTE - 1;
    await opened();
    expect(load).toHaveBeenCalledTimes(1);
    panel.close();
    clock += 1;
    let give!: (map: InterestMap) => void;
    load.mockReturnValue(new Promise((resolve) => (give = resolve)));
    for (let time = 0; time < 3; time++) {
      button.click();
      panel.close();
    }
    button.click();
    expect(load).toHaveBeenCalledTimes(2);
    give(MAP);
    await vi.waitFor(() => expect($(".tree")).not.toBeNull());
  });

  it("shows nothing if it was closed while it was being fetched", async () => {
    button.click();
    panel.close();
    await Promise.resolve();
    await Promise.resolve();
    expect($(".sheet")!.childElementCount).toBe(0);
  });
});

describe("going through the map", () => {
  it("goes to a topic's page and back to that topic on the map", async () => {
    await opened();
    expect($(".back")!.hidden).toBe(true);
    row("locks").click();
    expect(title()).toBe("locks");
    expect($(".tree")).toBeNull();
    expect(document.activeElement).toBe($(".back"));
    // On to what grew out of it, and from there to the map.
    $(".grown button")!.click();
    expect(title()).toBe("old keys");
    $(".back")!.click();
    expect(title()).toBe("What Mando is into");
    expect(document.activeElement).toBe(row("old keys"));
  });

  it("is empty again once it's closed, and opens on the map, with the keyboard back on the button", async () => {
    await opened();
    row("locks").click();
    $(".close")!.click();
    expect(panel.isOpen).toBe(false);
    expect($(".sheet")!.childElementCount).toBe(0);
    expect(document.activeElement).toBe(button);
    await opened();
    expect(title()).toBe("What Mando is into");
  });

  it("closes with a click beside it, not with one in it", async () => {
    await opened();
    $(".sheet")!.click();
    expect(panel.isOpen).toBe(true);
    panel.element.click();
    expect(panel.isOpen).toBe(false);
  });

  it("keeps its keys to itself: C in the map isn't for the camera", async () => {
    const heard = vi.fn();
    document.addEventListener("keydown", heard);
    await opened();
    row("locks").dispatchEvent(new KeyboardEvent("keydown", { key: "c", bubbles: true }));
    document.removeEventListener("keydown", heard);
    expect(heard).not.toHaveBeenCalled();
  });
});
