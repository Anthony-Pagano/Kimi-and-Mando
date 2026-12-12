// The three things he goes out for just for fun: the beach, shopping and the
// arcade (docs/plans/2026-12-13-outings.md). They go the way of a grocery run:
// paid for as he sets off, away for as long as it takes, then home again.

import type { ActionRequest, MandoActionName, WorldEvent, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { DIALS } from "../config/dials";
import { checkKimiAction } from "../kimi/kimi-actions";
import { applyNeedRates } from "../needs/apply-need-rates";
import { createWorld } from "../world/create-world";
import { ruleBreaks } from "../world/rules";
import { runTicks } from "../world/tick";
import { effect, isBig } from "./catalogue";
import { actionMinutes, checkAction } from "./check-action";
import { startAction } from "./start-action";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney

/** Each outing at its shortest, with the numbers from the plan's table. */
const OUTINGS: readonly { request: ActionRequest; coins: number; boredomPerHour: number; energy: number; cleanliness: number; hunger: number }[] = [
  { request: { action: "beachTrip", minutes: 60 }, coins: 0, boredomPerHour: -20, energy: -8, cleanliness: -15, hunger: 0 },
  { request: { action: "shoppingSpree" }, coins: -10, boredomPerHour: -35, energy: -5, cleanliness: 0, hunger: 35 },
  { request: { action: "arcadeTrip", minutes: 60 }, coins: -6, boredomPerHour: -30, energy: -8, cleanliness: 0, hunger: 20 },
];

/** A new world with him so bored that no outing takes his boredom all the way down to 0. */
function bored(): WorldState {
  const w = createWorld(START);
  return { ...w, mando: { ...w.mando, needs: { ...w.mando.needs, boredom: 90 } } };
}

/** The world just after he sets off, failing the test if he can't. */
function setOff(world: WorldState, request: ActionRequest): WorldState {
  const result = startAction(world, request);
  if (!result.ok) throw new Error(`Rejected: ${result.reason}`);
  return result.world;
}

/** The world once he's back, and all that happened meanwhile. No luck, so only the outing moves his coins. */
function thereAndBack(world: WorldState, request: ActionRequest): { world: WorldState; events: readonly WorldEvent[] } {
  return runTicks(setOff(world, request), actionMinutes(request) / DIALS.time.tickMinutes, () => 0.99);
}

describe.each(OUTINGS)("going out for fun: $request.action", ({ request, coins, boredomPerHour, energy, cleanliness, hunger }) => {
  it("takes him away, and is paid for as he sets off", () => {
    const w = bored();
    const out = setOff(w, request);
    expect(out.mando.location).toBe("away");
    expect(out.coins).toBe(w.coins + coins);
  });

  it("is a big action: nothing interrupts it, and Kimi can't talk to him but can leave a note", () => {
    const out = setOff(bored(), request);
    expect(isBig(request.action)).toBe(true);
    expect(checkAction(out, { action: "scrollPhone", minutes: 15 })).toMatch(/busy/);
    expect(checkKimiAction(out, { action: "talkToMando", words: "Rent!" })).not.toBeNull();
    expect(checkKimiAction(out, { action: "leaveNote", words: "Rent!" })).toBeNull();
  });

  it("lowers his boredom at its own rate all the while, and has its other effects when he's back", () => {
    const w = bored();
    const { world: back, events } = thereAndBack(w, request);
    const byRates = applyNeedRates(w.mando.needs, false, 60, { boredomPerHour });
    expect(back.mando.needs.boredom).toBeCloseTo(90 + boredomPerHour);
    expect(back.mando.needs.energy).toBeCloseTo(byRates.energy + energy);
    expect(back.mando.needs.cleanliness).toBeCloseTo(byRates.cleanliness + cleanliness);
    expect(back.mando.needs.hunger).toBeCloseTo(byRates.hunger + hunger);
    expect(events).toContainEqual({ type: "actionFinished", at: back.time, action: request.action });
  });

  it("ends at home in the living area, with nothing brought home and nothing earned", () => {
    const w = bored();
    const { world: back } = thereAndBack(w, request);
    expect(back.mando.location).toBe("livingArea");
    expect(back.mando.activity).toBeNull();
    expect(back.coins).toBe(w.coins + coins);
    expect(back.apartment.fridge).toEqual(w.apartment.fridge);
    expect(back.items).toEqual(w.items);
    expect(back.content).toEqual(w.content);
  });

  it("leaves the mess at home as it was: nobody's there to make any", () => {
    const w = bored();
    expect(thereAndBack(w, request).world.apartment.mess).toBe(w.apartment.mess);
  });

  it("breaks none of the world's rules", () => {
    const out = setOff(bored(), request);
    expect(ruleBreaks(out)).toEqual([]);
    expect(ruleBreaks(thereAndBack(bored(), request).world)).toEqual([]);
  });
});

describe("what it takes to go out for fun", () => {
  const withCoins = (coins: number): WorldState => ({ ...bored(), coins });

  it("shopping and the arcade need the coins, to the last one", () => {
    expect(checkAction(withCoins(9), { action: "shoppingSpree" })).toBe("Not enough coins: shoppingSpree costs 10, he has 9.");
    expect(checkAction(withCoins(10), { action: "shoppingSpree" })).toBeNull();
    expect(checkAction(withCoins(5), { action: "arcadeTrip", minutes: 60 })).toBe("Not enough coins: arcadeTrip costs 6, he has 5.");
    expect(checkAction(withCoins(6), { action: "arcadeTrip", minutes: 60 })).toBeNull();
  });

  it("the beach is free, so he can go without a coin", () => {
    expect(checkAction(withCoins(0), { action: "beachTrip", minutes: 60 })).toBeNull();
  });

  it("the arcade needs no controller: it still works when Kimi has hidden it", () => {
    const w = bored();
    expect(checkAction({ ...w, items: { ...w.items, controller: "hidden" } }, { action: "arcadeTrip", minutes: 60 })).toBeNull();
  });

  it("he chooses one to two hours for the beach and the arcade; shopping is always one", () => {
    for (const action of ["beachTrip", "arcadeTrip"] as const satisfies readonly MandoActionName[]) {
      expect(checkAction(bored(), { action })).toMatch(/Choose how long/);
      expect(checkAction(bored(), { action, minutes: 120 })).toBeNull();
      expect(checkAction(bored(), { action, minutes: 55 })).toMatch(/60 to 120/);
      expect(checkAction(bored(), { action, minutes: 125 })).toMatch(/60 to 120/);
    }
    expect(checkAction(bored(), { action: "shoppingSpree", minutes: 90 })).toMatch(/always takes 60/);
  });

  it("is only for the daytime: he sets off from 8:00 and before 17:00, so he's always home before dark", () => {
    const at = (hour: number, minute = 0): WorldState => ({ ...bored(), time: START + ((hour - 8) * 60 + minute) * 60_000 });
    for (const { request } of OUTINGS) {
      for (const time of [at(8), at(12), at(16, 55)]) expect(checkAction(time, request), request.action).toBeNull();
      for (const time of [at(0), at(7, 55), at(17), at(23)]) {
        expect(checkAction(time, request), request.action).toBe("That's a daytime thing: he can set off between 8:00 and 17:00.");
      }
    }
    // Groceries and shifts have no hours.
    for (const action of ["groceryRun", "workShift"] as const) expect(checkAction(at(23), { action })).toBeNull();
  });

  it("what he pays for comes with food, and the dearer the more; takeout still fills him up the most", () => {
    const { shoppingSpree, arcadeTrip, orderTakeout, eatFromFridge, eatInstantNoodles } = DIALS.mandoActions;
    expect(shoppingSpree.hunger).toBe(eatFromFridge.hunger);
    expect(arcadeTrip.hunger).toBe(eatInstantNoodles.hunger);
    expect(orderTakeout.hunger).toBeGreaterThan(shoppingSpree.hunger);
    expect(effect("beachTrip", "hunger")).toBe(0);
  });

  it("two hours at the beach do twice as much for his boredom as one, and no more sand", () => {
    const after = (minutes: number) => thereAndBack(bored(), { action: "beachTrip", minutes }).world.mando.needs;
    expect(90 - after(120).boredom).toBeCloseTo(2 * (90 - after(60).boredom));
    // The second hour only costs what any hour awake does.
    expect(after(60).cleanliness - after(120).cleanliness).toBeCloseTo(-DIALS.needs.cleanliness.perHourAwake);
  });
});
