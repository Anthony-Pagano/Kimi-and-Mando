// What to show of Kimi right now: which part of her action she's at, and
// what her help has left in the room. Read
// from the world, the look table in the config and the shown time, so the
// same state and time always give the same answer. Getting her there is
// the job of kimi-flight.ts.

import type { EpochMs, KimiActionName, WorldState } from "@kimi-mando/shared";
import type { KimiLook, KimiStage, KimiThingName, Visuals } from "../config/visuals";
import { fractionDone } from "./look-now";

/** The look of an action of hers; with none, or one the table doesn't know, what she does with nothing to do. */
export function kimiLook(action: KimiActionName | undefined, visuals: Visuals): KimiLook {
  const { looks, idle } = visuals.characters.kimi;
  return (action === undefined ? undefined : looks[action]) ?? idle;
}

/** Which part of her action the shown time falls in. */
export function stageFor(stages: readonly KimiStage[], activity: WorldState["kimi"]["activity"], time: EpochMs | null, visuals: Visuals): number {
  if (activity === null || time === null) return 0;
  const done = fractionDone(activity, time, visuals.characters.actionProgressCap);
  return Math.max(0, stages.findLastIndex((stage) => stage.from <= done));
}

/** The calendar day of a moment, where the apartment is. */
function dayOf(at: EpochMs, visuals: Visuals): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: visuals.history.timeZone }).format(at);
}

/**
 * What her help has left in the room: each exactly while the state says so.
 * Her plan is for the day she made it: the state keeps it, but the world
 * takes no notice of it after that (Sydney) day, so it's gone from the desk.
 */
export function thingsLeft({ help, time }: WorldState, visuals: Visuals): KimiThingName[] {
  const left: KimiThingName[] = [];
  if (help.note !== null) left.push("noteCard");
  if (help.plan !== null && dayOf(help.plan.madeAt, visuals) === dayOf(time, visuals)) left.push("planSheet");
  if (help.contentIdea !== null) left.push("ideaSquare");
  if (help.workStuffLaidOut) left.push("workClothes");
  return left;
}
