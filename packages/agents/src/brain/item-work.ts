// The things he asks for, for his hobbies (docs/design/hobbies.md, "Part 3").
// Somebody outside the simulation makes them, and that can take hours: at every
// step this says what he's waiting for and asks how it's going. Without a maker
// nothing can be made, and he isn't offered to ask.

import type { HobbyItem, ItemMaker, WorldState } from "@kimi-mando/shared";
import { itemArrived, itemFor, itemNotMade, noLongerNeeded, setWorkshop, waitingFor, type StepResult } from "@kimi-mando/sim";

export function itemWork(world: WorldState, maker: ItemMaker | undefined): StepResult {
  const now = setWorkshop(world, maker?.working() ?? false);
  const item: HobbyItem | null = waitingFor(now);
  // While he's still at his desk asking, nobody has heard him yet.
  const asking = now.mando.activity?.action === "requestItem";
  if (item === null || asking) return { world: now, events: [] };
  if (noLongerNeeded(now, item)) return itemNotMade(now, item.askedAt);
  if (maker === undefined) return { world: now, events: [] };
  // Asked again at every step, so a restart in between loses nothing.
  maker.want(item, itemFor(now, item.hobby));
  const outcome = maker.outcome(item);
  if (outcome === null) return { world: now, events: [] };
  return outcome === "ready" ? itemArrived(now, item.askedAt) : itemNotMade(now, item.askedAt);
}
