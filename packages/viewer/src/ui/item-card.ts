// The little card that says what one of the things for his hobbies is: the
// hobby, and what he asked for, in his own words. It hangs over the thing
// while that's pointed at, or after a tap on it. Both are put in as plain
// text: an AI wrote them, so they're never read as HTML.

import type { Camera } from "three";
import type { Visuals } from "../config/visuals";
import type { PointedAt } from "../scene/items";

export interface ItemCard {
  /** Says what this thing is; null closes it. */
  show(thing: PointedAt | null): void;
  /** Keeps it over the thing, in a window this big. Call it every frame; it does nothing while it's closed. */
  follow(camera: Camera, window: { readonly width: number; readonly height: number }): void;
}

/** `layer` is the bubbles': it covers the whole window, and lets every click through. */
export function createItemCard(layer: HTMLElement, visuals: Visuals): ItemCard {
  const { gap, margin } = visuals.items.card;
  const page = layer.ownerDocument;
  const card = page.createElement("div");
  card.className = "item-card";
  card.hidden = true;
  const hobby = page.createElement("h2");
  const words = page.createElement("p");
  card.append(hobby, words);
  layer.append(card);
  let open: PointedAt | null = null;

  function show(thing: PointedAt | null): void {
    // It's called for every move of the mouse.
    const same = thing?.item.askedAt === open?.item.askedAt;
    open = thing;
    if (same) return;
    card.hidden = thing === null;
    if (thing === null) return;
    hobby.textContent = thing.item.hobby;
    words.textContent = `“${thing.item.words}”`;
  }

  return {
    show,
    follow(camera, { width, height }) {
      if (open === null) return;
      const { x, y, z } = open.top.clone().project(camera);
      // It's gone, or the camera has turned away from it.
      if (!open.there() || Math.abs(x) > 1 || z > 1) return show(null);
      const inside = (at: number, size: number, most: number): number => Math.round(Math.max(margin, Math.min(most - margin - size, at)));
      const left = inside(((x + 1) / 2) * width - card.offsetWidth / 2, card.offsetWidth, width);
      const top = inside(((1 - y) / 2) * height - gap - card.offsetHeight, card.offsetHeight, height);
      card.style.transform = `translate(${left}px, ${top}px)`;
    },
  };
}
