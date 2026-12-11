// Finding what Kimi hid: by searching (15 minutes, 40% each try) or by
// stumbling on it while awake at home (3% an hour). When he finds it, he may
// work out that Kimi hid it: 60% if he was searching, 30% if he stumbled on it.
// See docs/design/needs-and-actions.md, "Hidden items".

import type { ItemLocation, ItemName, WorldEvent, WorldState } from "@kimi-mando/shared";
import type { StepResult } from "../actions/finish-action";
import { DIALS } from "../config/dials";

const ITEMS: readonly ItemName[] = ["controller", "phone"];

/** Where a found item ends up: the controller by the TV, the phone back in his pocket. */
const FOUND_AT: Readonly<Record<ItemName, ItemLocation>> = { controller: "livingArea", phone: "withMando" };

export function hiddenItems(world: WorldState): readonly ItemName[] {
  return ITEMS.filter((item) => world.items[item] === "hidden");
}

/** The chance of finding each hidden item in one go: a whole search, or one tick of stumbling. */
function findChance(searching: boolean): number {
  const rules = DIALS.hiddenItems;
  return searching ? rules.findChancePerSearch : (rules.stumbleChancePerHourAtHome * DIALS.time.tickMinutes) / 60;
}

/**
 * Rolls once for each hidden item; each one found also gets a roll for
 * whether he works out Kimi hid it. Draws no random numbers if nothing's hidden.
 */
export function findItems(world: WorldState, random: () => number, searching: boolean): StepResult {
  const { catchKimiChance } = DIALS.hiddenItems;
  const caughtChance = searching ? catchKimiChance.whenSearching : catchKimiChance.whenStumbling;
  let items = world.items;
  const events: WorldEvent[] = [];
  for (const item of hiddenItems(world)) {
    if (random() >= findChance(searching)) continue;
    const caughtKimi = random() < caughtChance;
    items = { ...items, [item]: FOUND_AT[item] };
    events.push({ type: "itemFound", at: world.time, item, searching, caughtKimi });
  }
  return { world: { ...world, items }, events };
}
