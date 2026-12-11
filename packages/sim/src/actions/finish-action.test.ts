import type { ActionRequest, WorldEvent, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { DIALS } from "../config/dials";
import { applyNeedRates } from "../needs/apply-need-rates";
import { createWorld } from "../world/create-world";
import { runTicks, tick } from "../world/tick";
import { actionMinutes, checkAction } from "./check-action";
import { startAction } from "./start-action";
import { seq } from "../test-helpers/seq";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const TICK = DIALS.time.tickMinutes;

/** Starts the action (failing the test if rejected) and runs ticks until it should be over. */
function doAction(world: WorldState, request: ActionRequest): { world: WorldState; events: readonly WorldEvent[] } {
  const result = startAction(world, request);
  if (!result.ok) throw new Error(`Rejected: ${result.reason}`);
  return runTicks(result.world, actionMinutes(request) / TICK);
}

/** The world with Mando's energy set to `energy`. */
function withEnergy(world: WorldState, energy: number): WorldState {
  return { ...world, mando: { ...world.mando, needs: { ...world.mando.needs, energy } } };
}

const finished = (events: readonly WorldEvent[]) => events.filter((e) => e.type === "actionFinished");

describe("finishing actions", () => {
  it("a shift pays at the end, costs energy on top of the awake rate, and brings him home", () => {
    const w = createWorld(START);
    const after = doAction(w, { action: "workShift" }).world;
    const byRates = applyNeedRates(w.mando.needs, false, 240, { boredomPerHour: 15 });
    expect(after.coins).toBe(w.coins + 30);
    expect(after.mando.needs.energy).toBeCloseTo(byRates.energy - 30);
    expect(after.mando.needs.boredom).toBeCloseTo(byRates.boredom);
    expect(after.mando.location).toBe("livingArea");
    expect(after.mando.activity).toBeNull();
  });

  it("finishes exactly at its end time, once", () => {
    const started = startAction(createWorld(START), { action: "shower" });
    if (!started.ok) throw new Error(started.reason);
    const early = runTicks(started.world, 15 / TICK - 1);
    expect(finished(early.events)).toHaveLength(0);
    const last = tick(early.world);
    expect(finished(last.events)).toEqual([{ type: "actionFinished", at: START + 15 * 60_000, action: "shower" }]);
  });

  it("he's free on the tick his action finishes", () => {
    const after = doAction(createWorld(START), { action: "shower" }).world;
    expect(checkAction(after, { action: "eatFromFridge" })).toBeNull();
  });

  it("a grocery run fills the fridge to 12, never more", () => {
    const w = createWorld(START);
    const nearlyFull = { ...w, apartment: { ...w.apartment, fridge: { meals: 10, preppedMeals: 0 } } };
    expect(doAction(nearlyFull, { action: "groceryRun" }).world.apartment.fridge.meals).toBe(12);
  });

  it("a shower sets cleanliness to 100", () => {
    expect(doAction(createWorld(START), { action: "shower" }).world.mando.needs.cleanliness).toBe(100);
  });

  it("waking from sleep resets boredom to 45, records the time, and gains 10 energy an hour", () => {
    const tired = withEnergy(createWorld(START), 10);
    const after = doAction(tired, { action: "sleep", minutes: 480 }).world;
    expect(after.mando.needs.boredom).toBe(DIALS.needs.boredom.onWakingResetsTo);
    expect(after.mando.wokeAt).toBe(START + 480 * 60_000);
    expect(after.mando.needs.energy).toBeCloseTo(90);
  });

  it("a nap doesn't count as waking up", () => {
    const w = createWorld(START);
    const after = doAction(w, { action: "nap", minutes: 30 }).world;
    expect(after.mando.wokeAt).toBeNull();
    expect(after.mando.needs.boredom).toBe(w.mando.needs.boredom);
  });

  it("a nap's flat +15 energy replaces the hourly sleep gain", () => {
    // Starts low so the 100 cap can't hide an extra gain.
    const after = doAction(withEnergy(createWorld(START), 40), { action: "nap", minutes: 60 }).world;
    expect(after.mando.needs.energy).toBeCloseTo(55);
  });

  it("filming adds an unposted video, and checking stats remembers the follower count", () => {
    const filmed = doAction(createWorld(START), { action: "filmContent" }).world;
    expect(filmed.content.unpostedVideos).toBe(1);
    const w = createWorld(START);
    const moreFollowers = { ...w, content: { ...w.content, followers: 150 } };
    expect(doAction(moreFollowers, { action: "checkFollowerStats" }).world.content.followersAtLastCheck).toBe(150);
  });

  it("the design's day: a shift and filming end 16 awake hours at about 21 energy (tired)", () => {
    const w = createWorld(START);
    const rested = { ...w, mando: { ...w.mando, needs: { ...w.mando.needs, energy: 100 } } };
    const afterShift = doAction(rested, { action: "workShift" }).world;
    const afterFilm = doAction(afterShift, { action: "filmContent" }).world;
    const endOfDay = runTicks(afterFilm, (10 * 60) / TICK).world;
    expect(endOfDay.mando.needs.energy).toBeCloseTo(21);
  });
});

describe("posting content", () => {
  it("a viral post pays out, gains followers and belief, and uses up the video", () => {
    const w = createWorld(START);
    const filmed = { ...w, content: { ...w.content, unpostedVideos: 1 } };
    const started = startAction(filmed, { action: "postContent" });
    if (!started.ok) throw new Error(started.reason);
    const { world, events } = runTicks(started.world, 5 / TICK, seq(0.99, 0.5, 0.5));
    expect(world.coins).toBe(w.coins + 28);
    expect(world.content.followers).toBe(w.content.followers + 350);
    expect(world.content.unpostedVideos).toBe(0);
    expect(world.mando.belief).toBe(w.mando.belief + DIALS.belief.change.viralPost);
    expect(events).toContainEqual({ type: "contentPosted", at: START + 5 * 60_000, outcome: "viral", coins: 28, followers: 350 });
  });
});

describe("checking follower stats", () => {
  it("reports how many followers he gained since the last check", () => {
    const w = createWorld(START);
    const grown = { ...w, content: { ...w.content, followers: 150, followersAtLastCheck: 100 } };
    const { events } = doAction(grown, { action: "checkFollowerStats" });
    expect(events).toContainEqual({ type: "statsChecked", at: START + 5 * 60_000, followers: 150, gained: 50 });
  });
});
