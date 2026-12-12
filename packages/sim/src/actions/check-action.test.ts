import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { createWorld } from "../world/create-world";
import { effect, lengthRange } from "./catalogue";
import { checkAction } from "./check-action";
import { aDraft, withDrafts } from "../test-helpers/videos";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const fresh = () => createWorld(START);

/** A fresh world with some fields changed. */
function withWorld(change: (w: WorldState) => WorldState): WorldState {
  return change(fresh());
}

describe("checkAction", () => {
  it("allows a shift in a fresh world", () => {
    expect(checkAction(fresh(), { action: "workShift" })).toBeNull();
  });

  it("rejects anything while Mando is busy", () => {
    const busy = withWorld((w) => ({
      ...w,
      mando: { ...w.mando, activity: { action: "watchTv", startedAt: START, endsAt: START + 3_600_000 } },
    }));
    expect(checkAction(busy, { action: "shower" })).toEqual(expect.any(String));
  });

  it("sleep needs a length from 360 to 540 minutes, in whole ticks", () => {
    expect(checkAction(fresh(), { action: "sleep" })).toEqual(expect.any(String));
    expect(checkAction(fresh(), { action: "sleep", minutes: 480 })).toBeNull();
    expect(checkAction(fresh(), { action: "sleep", minutes: 300 })).toEqual(expect.any(String));
    expect(checkAction(fresh(), { action: "sleep", minutes: 600 })).toEqual(expect.any(String));
    expect(checkAction(fresh(), { action: "sleep", minutes: 482 })).toEqual(expect.any(String));
  });

  it("a fixed-length action accepts only its own length", () => {
    expect(checkAction(fresh(), { action: "workShift", minutes: 240 })).toBeNull();
    expect(checkAction(fresh(), { action: "workShift", minutes: 60 })).toEqual(expect.any(String));
  });

  it("takeout needs enough coins", () => {
    expect(checkAction(withWorld((w) => ({ ...w, coins: 10 })), { action: "orderTakeout" })).toEqual(
      expect.any(String),
    );
    expect(checkAction(withWorld((w) => ({ ...w, coins: 15 })), { action: "orderTakeout" })).toBeNull();
  });

  it("eating and cooking need food in the fridge", () => {
    const empty = withWorld((w) => ({
      ...w,
      apartment: { ...w.apartment, fridge: { meals: 0, preppedMeals: 0 } },
    }));
    expect(checkAction(empty, { action: "eatFromFridge" })).toEqual(expect.any(String));
    expect(checkAction(empty, { action: "cookMeal" })).toEqual(expect.any(String));
  });

  it("gaming needs the controller in the living area", () => {
    const hidden = withWorld((w) => ({ ...w, items: { ...w.items, controller: "hidden" } }));
    expect(checkAction(hidden, { action: "gamingMarathon", minutes: 180 })).toEqual(expect.any(String));
  });

  it("scrolling needs his phone", () => {
    const hidden = withWorld((w) => ({ ...w, items: { ...w.items, phone: "hidden" } }));
    expect(checkAction(hidden, { action: "scrollPhone", minutes: 15 })).toEqual(expect.any(String));
  });

  it("posting needs a filmed video", () => {
    expect(checkAction(fresh(), { action: "postContent" })).toEqual(expect.any(String));
    const filmed = withWorld((w) => withDrafts(w, aDraft(1)));
    expect(checkAction(filmed, { action: "postContent" })).toBeNull();
  });
});

describe("catalogue", () => {
  it("reads effects and lengths from the dials", () => {
    expect(effect("workShift", "coins")).toBe(30);
    expect(effect("shower", "coins")).toBe(0);
    expect(lengthRange("gamingMarathon")).toEqual({ min: 180, max: 300 });
    expect(lengthRange("workShift")).toEqual({ min: 240, max: 240 });
  });
});
