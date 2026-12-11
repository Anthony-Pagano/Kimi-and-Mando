// Which spot Mando should be at, given his state. The viewer doesn't decide
// what he does: the world says his room and action; this only picks where in
// that room the action looks right (the config's spot tables).

import type { MandoState } from "@kimi-mando/shared";
import type { SpotName, Visuals } from "../config/visuals";

/** Where Mando should be: a spot, or out of the apartment. */
export type Target = SpotName | "away";

/**
 * The spot for Mando's state. `current` is where he is now (or null before
 * the first update): talking to Kimi keeps him there if it's in his room.
 */
export function spotFor(mando: MandoState, current: Target | null, visuals: Visuals): Target {
  const { spots, actionSpots, phoneActions, stayActions, roomSpots } = visuals.characters;
  const room = mando.location;
  if (room === "away") return "away";

  const idle = roomSpots[room].idle;
  const action = mando.activity?.action;
  if (action === undefined) return idle;

  if (stayActions.includes(action)) {
    return current !== null && current !== "away" && spots[current].room === room ? current : idle;
  }
  const forAction = actionSpots[action]?.[room];
  if (forAction !== undefined) return forAction;
  if (phoneActions.includes(action)) return roomSpots[room].phone;
  return idle;
}
