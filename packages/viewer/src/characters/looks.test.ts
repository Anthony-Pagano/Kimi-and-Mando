// The look table (config): every action has one, and what it names exists.

import { KIMI_ACTIONS, MANDO_ACTIONS } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { CLIP_NAMES, PROP_NAMES, VISUALS, type MandoLook } from "../config/visuals";

const { spots, kimiSpots } = VISUALS.characters;
const mandoLooks = VISUALS.characters.mando.looks;
const kimiLooks = VISUALS.characters.kimi.looks;

/** Every part of a look that can name clips and props: itself, its phases, its per-room and prepped-meal changes. */
function layersOf(look: MandoLook) {
  return [look, ...(look.phases ?? []), ...Object.values(look.inRoom ?? {}), ...(look.preppedMeal ? [look.preppedMeal] : [])];
}

describe("the look table", () => {
  it("has a look for every one of Mando's actions", () => {
    for (const action of MANDO_ACTIONS) expect(mandoLooks[action], action).toBeDefined();
  });

  it("has a look for every one of Kimi's actions", () => {
    for (const action of KIMI_ACTIONS) expect(kimiLooks[action], action).toBeDefined();
  });

  it("starts each action's phases at 0, in order", () => {
    for (const [action, look] of Object.entries(mandoLooks)) {
      const starts = (look.phases ?? []).map((phase) => phase.from);
      if (starts.length === 0) continue;
      expect(starts[0], action).toBe(0);
      expect([...starts].sort((a, b) => a - b), action).toEqual(starts);
      for (const start of starts) expect(start, action).toBeLessThan(1);
    }
  });

  it("names only real clips and props", () => {
    for (const [action, look] of Object.entries(mandoLooks)) {
      for (const layer of layersOf(look)) {
        if (layer.clip !== undefined) expect(CLIP_NAMES, action).toContain(layer.clip);
        for (const hold of layer.holds ?? []) expect(PROP_NAMES, action).toContain(hold.prop);
      }
    }
  });

  it("sends his routes to standing spots, and each stop's clip is a standing one", () => {
    for (const [action, look] of Object.entries(mandoLooks)) {
      if (typeof look.where !== "object" || !("route" in look.where)) continue;
      for (const stop of look.where.route) {
        expect(spots[stop.spot].pose, `${action} → ${stop.spot}`).toBe("stand");
        if (stop.clip) expect(VISUALS.characters.mando.clips.poses[stop.clip], action).toBe("stand");
      }
    }
  });

  it("sends Kimi's actions to spots that exist", () => {
    for (const [action, look] of Object.entries(kimiLooks)) {
      for (const { at } of look.stages) {
        if (at !== "mando" && at !== "wander" && at !== "rounds") expect(kimiSpots[at], action).toBeDefined();
      }
    }
  });
});
