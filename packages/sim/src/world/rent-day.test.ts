import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { effect, isBig } from "../actions/catalogue";
import { checkAction } from "../actions/check-action";
import { startAction } from "../actions/start-action";
import { nextRentDue } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { weeklyPoints } from "../kimi/kimi-catalogue";
import { createWorld } from "./create-world";
import { ruleBreaks } from "./rules";
import { runTicks, tick } from "./tick";
import { aDraft } from "../test-helpers/videos";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const MINUTE = 60_000;
const TICK = DIALS.time.tickMinutes;
const DUE = nextRentDue(START); // Mon 21 Dec 00:00 Sydney
const RENT = DIALS.economy.rentPerWeek;

/** The world one tick before the rent deadline, with some changes. */
function beforeDeadline(change: (w: WorldState) => WorldState = (w) => w): WorldState {
  return change({ ...createWorld(START), time: DUE - TICK * MINUTE });
}

describe("rent day: paid", () => {
  const paid = () => tick(beforeDeadline((w) => ({ ...w, coins: 130 })));

  it("takes the rent and leaves the rest with him", () => {
    const { world, events } = paid();
    expect(world.coins).toBe(130 - RENT);
    expect(events).toContainEqual({ type: "rentPaid", at: DUE, rent: RENT, coinsLeft: 30 });
  });

  it("counts a survived week, raises belief by 5 and nudges fortune up", () => {
    const { world } = paid();
    expect(world.record).toEqual({ weeksSurvived: 1, evictions: 0 });
    expect(world.mando.belief).toBe(DIALS.start.belief + 5);
    expect(world.fortune).toBeCloseTo(0.9 * 0.6 + 0.1);
  });

  it("resets Kimi's points from the new fortune", () => {
    const { world, events } = paid();
    expect(world.kimi.points).toBe(weeklyPoints(0.64));
    expect(events).toContainEqual({ type: "newWeek", at: DUE, points: weeklyPoints(0.64) });
  });
});

describe("rent day: what counts", () => {
  it("an action ending exactly at the deadline pays before the rent is taken", () => {
    const grinding = beforeDeadline((w) => ({
      ...w,
      coins: 90,
      mando: { ...w.mando, activity: { action: "lateNightGrind", startedAt: DUE - 120 * MINUTE, endsAt: DUE } },
    }));
    const { world, events } = tick(grinding);
    expect(world.record.weeksSurvived).toBe(1);
    expect(world.coins).toBe(90 + DIALS.mandoActions.lateNightGrind.coins - RENT);
    expect(events.map((e) => e.type)).toEqual(["actionFinished", "rentPaid", "newWeek", "luckWeekRolled"]);
  });
});

describe("rent day: evicted", () => {
  const broke = (w: WorldState): WorldState => ({
    ...w,
    coins: 70,
    mando: { ...w.mando, belief: 20 },
    apartment: { mess: 80, fridge: { meals: 5, preppedMeals: 2 } },
    items: { controller: "hidden", phone: "withMando" },
    content: { ...w.content, followers: 105, drafts: [aDraft(1), aDraft(2)] },
    help: { ...w.help, note: "Shift tomorrow?", cameraSetUp: true, workStuffLaidOut: true },
  });
  const evicted = () => tick(beforeDeadline(broke));

  it("takes every coin as back rent, and reports what was taken", () => {
    const { world, events } = evicted();
    expect(world.coins).toBe(0);
    expect(events).toContainEqual({ type: "evicted", at: DUE, coinsTaken: 70, followersLost: 21 });
  });

  it("empties the fridge, loses 20% of followers, keeps unposted videos", () => {
    const { world } = evicted();
    expect(world.apartment.fridge).toEqual({ meals: 0, preppedMeals: 0 });
    expect(world.content.followers).toBe(84);
    expect(world.content.drafts).toHaveLength(2);
  });

  it("keeps the video that's going up, and the one he has open", () => {
    const inHand = (w: WorldState): WorldState => ({ ...broke(w), content: { ...broke(w).content, posting: aDraft(3), editing: { filmedAt: 2, since: START } } });
    expect(tick(beforeDeadline(inHand)).world.content).toMatchObject({ posting: aDraft(3), editing: { filmedAt: 2 } });
  });

  it("is a new place: mess back to the start, hidden things turn up, Kimi's help is gone", () => {
    const { world } = evicted();
    expect(world.apartment.mess).toBe(DIALS.start.apartmentMess);
    expect(world.items).toEqual({ controller: "livingArea", phone: "withMando" });
    expect(world.help).toEqual(createWorld(START).help);
  });

  it("costs belief 30 (never below 0), counts the eviction, and drops fortune and her points only a little", () => {
    const { world } = evicted();
    expect(world.mando.belief).toBe(0);
    expect(world.record).toEqual({ weeksSurvived: 0, evictions: 1 });
    expect(world.fortune).toBeCloseTo(0.54);
    expect(world.kimi.points).toBe(48); // the design's example: 50 to 48, not to 35
  });

  it("starts moving out straight away if he's free", () => {
    const { world, events } = evicted();
    expect(world.mando.activity).toEqual({ action: "movingOut", startedAt: DUE, endsAt: DUE + 240 * MINUTE });
    expect(world.mando.movingOutPending).toBe(false);
    expect(events).toContainEqual({ type: "actionStarted", at: DUE, action: "movingOut", minutes: 240 });
    expect(ruleBreaks(world)).toEqual([]);
  });

  it("if he's asleep, moving out waits until he wakes", () => {
    const asleep = startAction(beforeDeadline(broke), { action: "sleep", minutes: 480 });
    if (!asleep.ok) throw new Error(asleep.reason);
    const night = tick(asleep.world).world;
    expect(night.mando.activity?.action).toBe("sleep");
    expect(night.mando.movingOutPending).toBe(true);
    expect(checkAction({ ...night, mando: { ...night.mando, activity: null } }, { action: "scrollPhone", minutes: 20 })).toMatch(
      /move out first/i,
    );
    const woken = runTicks(night, 480 / TICK - 1).world;
    expect(woken.mando.activity?.action).toBe("movingOut");
    expect(woken.mando.movingOutPending).toBe(false);
  });
});

describe("moving out", () => {
  it("is a 4-hour big action: energy -30 and cleanliness -20, boredom +15 an hour", () => {
    expect(isBig("movingOut")).toBe(true);
    expect(effect("movingOut", "energy")).toBe(-30);
    expect(effect("movingOut", "cleanliness")).toBe(-20);
    expect(DIALS.mandoActions.movingOut).toMatchObject({ minutes: 240, boredomPerHour: 15 });
  });

  it("is never his choice", () => {
    expect(checkAction(createWorld(START), { action: "movingOut" })).toMatch(/isn't something he chooses/i);
  });
});
