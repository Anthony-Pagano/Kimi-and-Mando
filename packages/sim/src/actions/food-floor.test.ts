import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { DIALS } from "../config/dials";
import { createWorld } from "../world/create-world";
import { runTicks } from "../world/tick";
import { checkAction } from "./check-action";
import { startAction } from "./start-action";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const GROCERIES = -DIALS.mandoActions.groceryRun.coins; // 8
const noodles = { action: "eatInstantNoodles" } as const;

/** Broke and hungry, with an empty fridge, in the bedroom. */
const broke = (coins = GROCERIES - 1, meals = 0): WorldState => {
  const w = createWorld(START);
  return {
    ...w,
    coins,
    mando: { ...w.mando, needs: { ...w.mando.needs, hunger: 20 } },
    apartment: { ...w.apartment, fridge: { meals, preppedMeals: 0 } },
  };
};

describe("instant noodles: the food floor", () => {
  it("are there when the fridge is empty and he can't afford a grocery run", () => {
    expect(checkAction(broke(), noodles)).toBeNull();
    expect(checkAction(broke(0), noodles)).toBeNull();
  });

  it("aren't offered when there's food in the fridge, or money for groceries", () => {
    expect(checkAction(broke(GROCERIES - 1, 1), noodles)).toMatch(/food in the fridge/i);
    expect(checkAction(broke(GROCERIES), noodles)).toMatch(/can afford a grocery run/i);
  });

  it("are free, take 10 minutes in the kitchen, and give +20 hunger", () => {
    const started = startAction(broke(3), noodles);
    if (!started.ok) throw new Error(started.reason);
    expect(started.world.coins).toBe(3);
    expect(started.world.mando.location).toBe("kitchen");
    const ticks = 10 / DIALS.time.tickMinutes;
    const ate = runTicks(started.world, ticks).world;
    const idle = runTicks(broke(3), ticks).world;
    expect(ate.mando.activity).toBeNull();
    expect(ate.mando.needs.hunger - idle.mando.needs.hunger).toBeCloseTo(20);
  });
});
