// @vitest-environment happy-dom
import type { HobbyItem } from "@kimi-mando/shared";
import { PerspectiveCamera, Vector3 } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { PointedAt } from "../scene/items";
import { createItemCard } from "./item-card";

const WINDOW = { width: 800, height: 600 };
const SIZE = { width: 200, height: 60 };
const camera = new PerspectiveCamera(40, WINDOW.width / WINDOW.height, 0.1, 50);
camera.position.set(0, 0, 10);
camera.updateMatrixWorld(true);

function thing(top: Vector3, more: Partial<HobbyItem> = {}, there = (): boolean => true): PointedAt {
  return { item: { askedAt: 1, hobby: "chess", level: 3, words: "a wooden board", price: 10, state: "here", place: 0, ...more }, distance: 5, top, there };
}

let layer: HTMLElement;
beforeEach(() => void (layer = document.createElement("div")));
function setUp() {
  const card = createItemCard(layer, VISUALS);
  const element = layer.querySelector<HTMLElement>(".item-card")!;
  Object.defineProperties(element, { offsetWidth: { value: SIZE.width }, offsetHeight: { value: SIZE.height } });
  const at = (): number[] => [...element.style.transform.matchAll(/-?[\d.]+/g)].map(Number);
  return { card, element, at };
}

describe("the card that says what a thing is", () => {
  it("says the hobby and his words, as plain text, and not the level", () => {
    const { card, element } = setUp();
    expect(element.hidden).toBe(true);
    card.show(thing(new Vector3(), { hobby: "<b>chess</b>", words: `<img src=x onerror="alert(1)">` }));
    expect(element.hidden).toBe(false);
    expect(element.textContent).toBe(`<b>chess</b>“<img src=x onerror="alert(1)">”`);
    expect(element.querySelector("b, img")).toBeNull();
    card.show(null);
    expect(element.hidden).toBe(true);
  });

  it("hangs over the thing, in the middle", () => {
    const { card, at } = setUp();
    card.show(thing(new Vector3(0, 0, 0)));
    card.follow(camera, WINDOW);
    expect(at()).toEqual([400 - 100, 300 - 60 - VISUALS.items.card.gap]);
  });

  it("stays inside the window", () => {
    const { card, at } = setUp();
    const { margin } = VISUALS.items.card;
    card.show(thing(new Vector3(-4.6, 3.6, 0)));
    card.follow(camera, WINDOW);
    expect(at()).toEqual([margin, margin]);
  });

  it("closes when the thing goes, or the camera turns away from it", () => {
    const { card, element } = setUp();
    let there = true;
    card.show(thing(new Vector3(), {}, () => there));
    card.follow(camera, WINDOW);
    expect(element.hidden).toBe(false);
    there = false;
    card.follow(camera, WINDOW);
    expect(element.hidden).toBe(true);
    for (const top of [new Vector3(9, 0, 0), new Vector3(0, 0, 20)]) {
      card.show(thing(top));
      card.follow(camera, WINDOW);
      expect(element.hidden).toBe(true);
    }
  });
});
