import type { KimiActionName, KimiRequest, MandoActionName, WorldEvent, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { startAction } from "../actions/start-action";
import { nextRentDue } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { createWorld } from "../world/create-world";
import { runTicks } from "../world/tick";
import { checkKimiAction, startKimiAction } from "./kimi-actions";
import { isFun, kimiCost, kimiMinutes, weeklyPoints } from "./kimi-catalogue";
import { publishVideo } from "../content/videos";
import { aDraft, withDrafts } from "../test-helpers/videos";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const TICK = DIALS.time.tickMinutes;
const fresh = () => createWorld(START);
const ask = (action: KimiActionName, words = ""): KimiRequest => ({ action, words });

/** Mando in the middle of an action (gaming, sleeping, a shift), started through the sim. */
function mandoDoing(world: WorldState, action: MandoActionName, minutes?: number): WorldState {
  const started = startAction(world, minutes === undefined ? { action } : { action, minutes });
  if (!started.ok) throw new Error(started.reason);
  return started.world;
}

/** Dice that never come up lucky: Mando doesn't happen to stumble on what she has just hidden (a small chance every tick). */
const unlucky = (): number => 0.999;

/** Starts Kimi's action (failing the test if rejected) and runs ticks until it's done. */
function kimiDoes(world: WorldState, request: KimiRequest): { world: WorldState; events: readonly WorldEvent[] } {
  const started = startKimiAction(world, request);
  if (!started.ok) throw new Error(started.reason);
  return runTicks(started.world, kimiMinutes(request.action) / TICK, unlucky);
}

describe("Kimi's points", () => {
  it("weekly budget follows fortune: 50 at the start, 35 to 60 overall", () => {
    expect(weeklyPoints(DIALS.fortune.starting)).toBe(50);
    expect(weeklyPoints(0)).toBe(35);
    expect(weeklyPoints(1)).toBe(60);
  });

  it("costs come from the dials and are paid when she starts", () => {
    expect(kimiCost("hidePhone")).toBe(6);
    expect(kimiCost("wait")).toBe(0);
    const started = startKimiAction(fresh(), ask("tidyApartment"));
    expect(started.ok && started.world.kimi.points).toBe(50 - 3);
  });

  it("conversation is free, even with no points left; pressure isn't", () => {
    const broke = { ...fresh(), kimi: { points: 0, activity: null } };
    for (const action of ["talkToMando", "encourageOrPraise"] as const) {
      expect(checkKimiAction(broke, ask(action, "You've got this.")), action).toBeNull();
      const started = startKimiAction(broke, ask(action, "You've got this."));
      expect(started.ok && started.world.kimi.points, action).toBe(0);
    }
    for (const action of ["guiltTrip", "bringUpPastFailures"] as const) {
      expect(checkKimiAction(broke, ask(action, "Again?")), action).toMatch(/not enough points/i);
    }
  });

  it("refuses what she can't afford, and charges nothing", () => {
    const poor = { ...fresh(), kimi: { points: 3, activity: null } };
    expect(checkKimiAction(poor, ask("hideController"))).toMatch(/not enough points/i);
    const result = startKimiAction(poor, ask("hideController"));
    expect(result.ok).toBe(false);
    expect(poor.kimi.points).toBe(3);
  });

  it("refuses a second action while she's busy", () => {
    const started = startKimiAction(fresh(), ask("tidyApartment"));
    if (!started.ok) throw new Error(started.reason);
    expect(checkKimiAction(started.world, ask("talkToMando", "Hey."))).toMatch(/busy/i);
  });
});

describe("talking and writing", () => {
  it("talking needs words and a Mando who can hear: home, awake, not in a big action", () => {
    expect(checkKimiAction(fresh(), ask("talkToMando", "Morning!"))).toBeNull();
    expect(checkKimiAction(fresh(), ask("talkToMando", ""))).toMatch(/needs words/i);
    expect(checkKimiAction(mandoDoing(fresh(), "workShift"), ask("guiltTrip", "Again?"))).toMatch(/out/i);
    expect(checkKimiAction(mandoDoing(fresh(), "sleep", 480), ask("encourageOrPraise", "Hi"))).toMatch(/asleep/i);
    expect(checkKimiAction(mandoDoing(fresh(), "gamingMarathon", 180), ask("talkToMando", "Hey"))).toMatch(/busy/i);
    // Small actions don't stop him listening.
    expect(checkKimiAction(mandoDoing(fresh(), "scrollPhone", 15), ask("talkToMando", "Hey"))).toBeNull();
  });

  it("when he has just spoken to her he hears her answer, even starting a shift, his sleep or a big action", () => {
    for (const world of [mandoDoing(fresh(), "workShift"), mandoDoing(fresh(), "sleep", 480), mandoDoing(fresh(), "gamingMarathon", 180)]) {
      expect(checkKimiAction(world, ask("talkToMando", "Night!"), true)).toBeNull();
      expect(startKimiAction(world, ask("talkToMando", "Night!"), true).ok).toBe(true);
      expect(startKimiAction(world, ask("talkToMando", "Night!")).ok).toBe(false);
    }
  });

  it("waiting is free and silent: words are rejected, and silence changes nothing", () => {
    expect(checkKimiAction(fresh(), ask("wait", "Fine."))).toBe("Waiting is silent: to be heard, choose talkToMando when it's on your list. It's free.");
    const w = fresh();
    const waited = startKimiAction(w, ask("wait"));
    expect(waited).toEqual({ ok: true, world: w, event: null });
  });

  it("writing actions need words, and a note only goes where he'll find it later", () => {
    expect(checkKimiAction(fresh(), ask("makePlan", ""))).toMatch(/needs words/i);
    expect(checkKimiAction(fresh(), ask("leaveNote", "Back soon?"))).toMatch(/home/i);
    const away = mandoDoing(fresh(), "workShift");
    expect(kimiDoes(away, ask("leaveNote", "Proud of you.")).world.help.note).toBe("Proud of you.");
  });

  it("a plan records when it was made; an idea waits until he films", () => {
    const planned = kimiDoes(fresh(), ask("makePlan", "Shift at 2, film at 7.")).world;
    expect(planned.help.plan).toEqual({ text: "Shift at 2, film at 7.", madeAt: START + 30 * 60_000 });
    const idea = kimiDoes(fresh(), ask("prepareContentIdea", "Rate your fridge like a restaurant.")).world;
    expect(idea.help.contentIdea).toBe("Rate your fridge like a restaurant.");
    expect(checkKimiAction(idea, ask("prepareContentIdea", "Another one"))).toMatch(/already/i);
  });

  it("an idea is for his next video, so there's none while he's filming or has a video to post", () => {
    const idea = ask("prepareContentIdea", "It's already filmed. It just needs posting.");
    expect(checkKimiAction(mandoDoing(fresh(), "filmContent"), idea)).toMatch(/filming/i);
    const w = fresh();
    const filmed = withDrafts(w, aDraft(1));
    expect(checkKimiAction(filmed, idea)).toMatch(/post/i);
    // Once it's posted, she can think of the next one.
    const ready = runTicks(mandoDoing(filmed, "postContent"), 1, unlucky).world;
    expect(checkKimiAction(ready, idea)).toMatch(/post/i);
    const posted = publishVideo(ready, unlucky).world;
    expect(checkKimiAction(posted, idea)).toBeNull();
  });
});

describe("helping", () => {
  it("setting up the camera and laying out work clothes stay done until used", () => {
    const camera = kimiDoes(fresh(), ask("setUpCamera")).world;
    expect(camera.help.cameraSetUp).toBe(true);
    expect(checkKimiAction(camera, ask("setUpCamera"))).toMatch(/already/i);
    const clothes = kimiDoes(fresh(), ask("layOutWorkStuff")).world;
    expect(clothes.help.workStuffLaidOut).toBe(true);
    expect(checkKimiAction(clothes, ask("layOutWorkStuff"))).toMatch(/already/i);
  });

  it("prepping a meal turns a fridge meal into a prepped one", () => {
    const done = kimiDoes(fresh(), ask("prepMeal")).world;
    expect(done.apartment.fridge).toEqual({ meals: DIALS.start.fridgeMeals, preppedMeals: 1 });
    const allPrepped = { ...fresh(), apartment: { ...fresh().apartment, fridge: { meals: 1, preppedMeals: 1 } } };
    expect(checkKimiAction(allPrepped, ask("prepMeal"))).toMatch(/no unprepped meal/i);
  });

  it("tidying takes 30 off the mess when she finishes", () => {
    const messy = { ...fresh(), apartment: { ...fresh().apartment, mess: 60 } };
    const started = startKimiAction(messy, ask("tidyApartment"));
    if (!started.ok) throw new Error(started.reason);
    expect(started.world.apartment.mess).toBe(60); // nothing yet
    const done = runTicks(started.world, 60 / TICK).world;
    // 30 off, plus the mess Mando makes while awake at home for that hour.
    expect(done.apartment.mess).toBeCloseTo(60 - 30 + DIALS.apartment.mess.perHourAwakeAtHome);
  });
});

describe("hiding things", () => {
  it("hides the controller, but not while he's gaming with it", () => {
    expect(kimiDoes(fresh(), ask("hideController")).world.items.controller).toBe("hidden");
    expect(checkKimiAction(mandoDoing(fresh(), "gamingMarathon", 180), ask("hideController"))).toMatch(/using/i);
  });

  it("takes his phone only when it isn't on him or he's asleep", () => {
    expect(checkKimiAction(fresh(), ask("hidePhone"))).toMatch(/on him/i);
    const asleep = mandoDoing(fresh(), "sleep", 480);
    expect(kimiDoes(asleep, ask("hidePhone")).world.items.phone).toBe("hidden");
  });

  it("can't hide what's already hidden", () => {
    const hidden = kimiDoes(fresh(), ask("hideController")).world;
    expect(checkKimiAction(hidden, ask("hideController"))).toMatch(/already hidden/i);
  });
});

describe("Kimi in the tick", () => {
  it("her action finishes on time, with an event, and she's free again", () => {
    const { world, events } = kimiDoes(fresh(), ask("setUpCamera"));
    expect(world.kimi.activity).toBeNull();
    expect(events).toContainEqual({ type: "kimiActionFinished", at: START + 15 * 60_000, action: "setUpCamera", words: "" });
  });

  it("the rent deadline starts a new week: her points reset to the weekly budget", () => {
    const due = nextRentDue(START);
    const justBefore = { ...fresh(), time: due - TICK * 60_000, kimi: { points: 7, activity: null } };
    const { world, events } = runTicks(justBefore, 1);
    expect(world.kimi.points).toBe(weeklyPoints(world.fortune));
    expect(events).toContainEqual({ type: "newWeek", at: due, points: weeklyPoints(world.fortune) });
    // Not again on the next tick.
    expect(runTicks(world, 1).events.filter((e) => e.type === "newWeek")).toEqual([]);
  });
});

describe("Kimi having fun on her own", () => {
  const FUN = ["playHisGame", "danceAround", "napOnHisBed"] as const;
  const out = (): WorldState => mandoDoing(fresh(), "groceryRun");

  it("is free, and only for while he's out", () => {
    for (const action of FUN) {
      expect(isFun(action), action).toBe(true);
      expect(checkKimiAction(out(), ask(action)), action).toBeNull();
      expect(checkKimiAction(fresh(), ask(action)), action).toBe("That's for when Mando is out.");
      // With no points left she can still do it.
      expect(checkKimiAction({ ...out(), kimi: { points: 0, activity: null } }, ask(action)), action).toBeNull();
    }
    expect(isFun("wait")).toBe(false);
    expect(isFun("tidyApartment")).toBe(false);
  });

  it("changes nothing in the world, whatever she does", () => {
    for (const action of FUN) {
      const { world: after, events } = kimiDoes(out(), ask(action));
      const { world: without } = runTicks(out(), kimiMinutes(action) / TICK, unlucky);
      expect(after, action).toEqual(without);
      expect(events).toContainEqual({ type: "kimiActionFinished", at: after.time, action, words: "" });
    }
  });

  it("can't be his game once the controller is hidden", () => {
    const hidden = { ...out(), items: { controller: "hidden", phone: "withMando" } } as const;
    expect(checkKimiAction(hidden, ask("playHisGame"))).toBe("The controller isn't in the living area.");
    expect(checkKimiAction(hidden, ask("danceAround"))).toBeNull();
  });

  it("is over the moment he walks in, however long she had left", () => {
    for (const action of [...FUN, "tidyApartment"] as const) {
      // Ten minutes before he's back from his hour at the shops.
      const { world: late } = runTicks(out(), 50 / TICK, unlucky);
      const started = startKimiAction(late, ask(action));
      if (!started.ok) throw new Error(started.reason);
      const { world: after, events } = runTicks(started.world, 10 / TICK, unlucky);
      expect(after.mando.location).toBe("livingArea");
      // Helping him goes on; only the fun stops.
      expect(after.kimi.activity === null, action).toBe(isFun(action));
      expect(events.some((event) => event.type === "kimiActionFinished"), action).toBe(isFun(action));
    }
  });
});
