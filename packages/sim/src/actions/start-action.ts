// Starting one of Mando's actions: check it's possible, pay its costs, move him
// to where it happens, and record it as his activity. Its results arrive when
// the tick finishes it (finish-action.ts): you pay at the counter, you eat after.

import type { ActionRequest, MandoLocation, WorldEvent, WorldState } from "@kimi-mando/shared";
import { ACTION_PLACES, effect } from "./catalogue";
import { actionMinutes, checkAction } from "./check-action";

const MS_PER_MINUTE = 60 * 1000;

export type StartResult =
  | { readonly ok: true; readonly world: WorldState; readonly event: WorldEvent }
  | { readonly ok: false; readonly reason: string };

export function startAction(world: WorldState, request: ActionRequest): StartResult {
  const reason = checkAction(world, request);
  if (reason !== null) return { ok: false, reason };

  const { action } = request;
  const minutes = actionMinutes(request);

  // Costs are paid now. Only negative effects count here; gains come at the end.
  const coinsSpent = Math.min(0, effect(action, "coins"));
  const mealsUsed = Math.min(0, effect(action, "fridgeMeals"));
  const fridge = world.apartment.fridge;

  const next: WorldState = {
    ...world,
    coins: world.coins + coinsSpent,
    mando: {
      ...world.mando,
      location: placeFor(action, world.mando.location),
      activity: { action, startedAt: world.time, endsAt: world.time + minutes * MS_PER_MINUTE },
    },
    apartment: { ...world.apartment, fridge: { ...fridge, meals: fridge.meals + mealsUsed } },
  };

  return { ok: true, world: next, event: { type: "actionStarted", at: world.time, action, minutes } };
}

/** Where Mando does the action, given where he is now. */
function placeFor(action: ActionRequest["action"], current: MandoLocation): MandoLocation {
  const place = ACTION_PLACES[action];
  if (place === "anywhere" || place.includes(current)) return current;
  return place[0] ?? current;
}
