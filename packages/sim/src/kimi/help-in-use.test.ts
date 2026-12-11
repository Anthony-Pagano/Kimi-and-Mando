import type { ActionRequest, KimiHelp, WorldEvent, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { actionMinutes, checkAction } from "../actions/check-action";
import { startAction } from "../actions/start-action";
import { DIALS } from "../config/dials";
import { seq } from "../test-helpers/seq";
import { createWorld } from "../world/create-world";
import { runTicks, tick } from "../world/tick";
import { planFor, readNote } from "./help";
import { startKimiAction } from "./kimi-actions";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const TICK = DIALS.time.tickMinutes;
const fresh = () => createWorld(START);
const withHelp = (world: WorldState, help: Partial<KimiHelp>): WorldState => ({ ...world, help: { ...world.help, ...help } });
const withNeeds = (world: WorldState, needs: Partial<WorldState["mando"]["needs"]>): WorldState => ({
  ...world,
  mando: { ...world.mando, needs: { ...world.mando.needs, ...needs } },
});

function doAction(world: WorldState, request: ActionRequest, random?: () => number): { world: WorldState; events: readonly WorldEvent[] } {
  const started = startAction(world, request);
  if (!started.ok) throw new Error(started.reason);
  return runTicks(started.world, actionMinutes(request) / TICK, random);
}

describe("filming with Kimi's help", () => {
  it("a set-up camera makes filming cost 12 energy instead of 25 and lowers boredom 15 an hour, once", () => {
    const base = withNeeds(fresh(), { energy: 50, boredom: 45 });
    const plain = doAction(base, { action: "filmContent" }).world;
    const helped = doAction(withHelp(base, { cameraSetUp: true }), { action: "filmContent" }).world;
    expect(plain.mando.needs.energy - helped.mando.needs.energy).toBeCloseTo(-25 + 12);
    expect(helped.mando.needs.boredom).toBeCloseTo(45 - 2 * 15);
    expect(plain.mando.needs.boredom).toBeCloseTo(45 - 2 * 10);
    expect(helped.help.cameraSetUp).toBe(false);
  });

  it("her idea is used up by filming, and the video carries it", () => {
    const filmed = doAction(withHelp(fresh(), { contentIdea: "Fridge review" }), { action: "filmContent" }).world;
    expect(filmed.help.contentIdea).toBeNull();
    expect(filmed.content).toMatchObject({ unpostedVideos: 1, ideaVideos: 1 });
    expect(doAction(fresh(), { action: "filmContent" }).world.content.ideaVideos).toBe(0);
  });

  it("posting a video made from her idea rolls with her idea's odds", () => {
    const ready = (ideaVideos: number) => ({ ...fresh(), content: { ...fresh().content, unpostedVideos: 1, ideaVideos } });
    const roll = () => seq(0.95, 0, 0); // viral with the idea (from 0.94), decent without (from 0.97)
    const withIdea = doAction(ready(1), { action: "postContent" }, roll());
    expect(withIdea.events).toContainEqual(expect.objectContaining({ type: "contentPosted", outcome: "viral" }));
    expect(withIdea.world.content).toMatchObject({ unpostedVideos: 0, ideaVideos: 0 });
    const without = doAction(ready(0), { action: "postContent" }, roll());
    expect(without.events).toContainEqual(expect.objectContaining({ type: "contentPosted", outcome: "decent" }));
  });
});

describe("other help", () => {
  it("a prepped meal is eaten first and gives +60 hunger instead of +35", () => {
    const hungry = withNeeds(fresh(), { hunger: 20 });
    const plain = doAction(hungry, { action: "eatFromFridge" }).world;
    const prepped = { ...hungry, apartment: { ...hungry.apartment, fridge: { meals: 6, preppedMeals: 1 } } };
    const ate = doAction(prepped, { action: "eatFromFridge" }).world;
    expect(ate.mando.needs.hunger - plain.mando.needs.hunger).toBeCloseTo(60 - 35);
    expect(ate.apartment.fridge).toEqual({ meals: 5, preppedMeals: 0 });
  });

  it("the fridge never shows more prepped meals than meals", () => {
    // He eats the last meal while she's prepping it: her prep finds nothing left.
    const oneMeal = { ...fresh(), apartment: { ...fresh().apartment, fridge: { meals: 1, preppedMeals: 0 } } };
    const prepping = startKimiAction(oneMeal, { action: "prepMeal", words: "" });
    if (!prepping.ok) throw new Error(prepping.reason);
    const eaten = doAction(prepping.world, { action: "eatFromFridge" }).world;
    const afterPrep = runTicks(eaten, (30 - 15) / TICK).world;
    expect(afterPrep.apartment.fridge).toEqual({ meals: 0, preppedMeals: 0 });
    // Cooking the only meal, which happens to be prepped, uses up the prepped one.
    const onlyPrepped = { ...fresh(), apartment: { ...fresh().apartment, fridge: { meals: 1, preppedMeals: 1 } } };
    expect(doAction(onlyPrepped, { action: "cookMeal" }).world.apartment.fridge).toEqual({ meals: 0, preppedMeals: 0 });
  });

  it("starting a shift or a late-night grind uses up the laid-out work clothes", () => {
    for (const action of ["workShift", "lateNightGrind"] as const) {
      const started = startAction(withHelp(fresh(), { workStuffLaidOut: true }), { action });
      expect(started.ok && started.world.help.workStuffLaidOut).toBe(false);
    }
  });

  it("her plan shows for the rest of the Sydney day it was made, then it's gone", () => {
    const planned = withHelp(fresh(), { plan: { text: "Shift at 2.", madeAt: START } });
    expect(planFor(planned)).toBe("Shift at 2.");
    expect(planFor({ ...planned, time: START + 15 * 60 * 60_000 })).toBe("Shift at 2."); // 23:00 the same day
    expect(planFor({ ...planned, time: START + 17 * 60 * 60_000 })).toBeNull(); // 01:00 the next day
  });

  it("reading her note clears it", () => {
    const { world, note } = readNote(withHelp(fresh(), { note: "Proud of you." }));
    expect(note).toBe("Proud of you.");
    expect(world.help.note).toBeNull();
    expect(readNote(fresh()).note).toBeNull();
  });
});

describe("talking to Kimi", () => {
  it("takes 5 minutes and changes nothing but the clock and his needs", () => {
    expect(actionMinutes({ action: "talkToKimi" })).toBe(5);
    const { world } = doAction(fresh(), { action: "talkToKimi" });
    expect(world.coins).toBe(fresh().coins);
    expect(world.mando.location).toBe("bedroom");
  });
});

describe("finding hidden items", () => {
  const hidden = (): WorldState => ({ ...fresh(), items: { controller: "hidden", phone: "withMando" } });

  it("searching only makes sense when something's missing", () => {
    expect(checkAction(fresh(), { action: "searchForItem" })).toMatch(/nothing's missing/i);
    expect(checkAction(hidden(), { action: "searchForItem" })).toBeNull();
  });

  it("a search finds it at 40%, puts it back, and works out Kimi hid it at 60%", () => {
    const found = doAction(hidden(), { action: "searchForItem" }, seq(0.39, 0.59));
    expect(found.world.items.controller).toBe("livingArea");
    expect(found.events).toContainEqual({ type: "itemFound", at: START + 15 * 60_000, item: "controller", searching: true, caughtKimi: true });
    const notCaught = doAction(hidden(), { action: "searchForItem" }, seq(0.39, 0.6));
    expect(notCaught.events).toContainEqual(expect.objectContaining({ type: "itemFound", caughtKimi: false }));
  });

  it("a search can fail", () => {
    const failed = doAction(hidden(), { action: "searchForItem" }, seq(0.4));
    expect(failed.world.items.controller).toBe("hidden");
    expect(failed.events.some((e) => e.type === "itemFound")).toBe(false);
  });

  it("a found phone goes back in his pocket", () => {
    const phoneGone = { ...fresh(), items: { controller: "livingArea" as const, phone: "hidden" as const } };
    expect(doAction(phoneGone, { action: "searchForItem" }, seq(0, 0.9)).world.items.phone).toBe("withMando");
  });

  it("while awake at home he can stumble on it: 3% an hour, worked out at 30%", () => {
    const perTick = (DIALS.hiddenItems.stumbleChancePerHourAtHome * TICK) / 60;
    const stumbled = tick(hidden(), seq(perTick - 0.0001, 0.29));
    expect(stumbled.world.items.controller).toBe("livingArea");
    expect(stumbled.events).toContainEqual(expect.objectContaining({ type: "itemFound", searching: false, caughtKimi: true }));
    expect(tick(hidden(), seq(perTick, 0)).world.items.controller).toBe("hidden");
  });

  it("finding rolls its own dice, so what's hidden can't shift the posting luck", () => {
    const noWorldDice = () => {
      throw new Error("drew from the posting dice");
    };
    const perTick = (DIALS.hiddenItems.stumbleChancePerHourAtHome * TICK) / 60;
    expect(tick(hidden(), noWorldDice, seq(perTick - 0.0001, 0.29)).world.items.controller).toBe("livingArea");
    const searching = startAction(hidden(), { action: "searchForItem" });
    if (!searching.ok) throw new Error(searching.reason);
    const searched = runTicks(searching.world, actionMinutes({ action: "searchForItem" }) / TICK, noWorldDice, seq(0.39, 0.59));
    expect(searched.world.items.controller).toBe("livingArea");
  });

  it("no stumbling while he's asleep or out (no random numbers are even drawn)", () => {
    const asleep = startAction(hidden(), { action: "sleep", minutes: 480 });
    if (!asleep.ok) throw new Error(asleep.reason);
    expect(tick(asleep.world, seq()).world.items.controller).toBe("hidden");
    const out = startAction(hidden(), { action: "workShift" });
    if (!out.ok) throw new Error(out.reason);
    expect(tick(out.world, seq()).world.items.controller).toBe("hidden");
  });
});
