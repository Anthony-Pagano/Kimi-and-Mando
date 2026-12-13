// What to show of Kimi right now: which part of her action she's at, and
// what her help has left in the room. Read
// from the world, the look table in the config and the shown time, so the
// same state and time always give the same answer. Getting her there is
// the job of kimi-flight.ts.

import type { EpochMs, KimiActionName, WorldState } from "@kimi-mando/shared";
import type { KimiAfter, KimiLook, KimiStage, KimiThingName, Vec3, Visuals } from "../config/visuals";
import { Vector3 } from "three";
import { withStep } from "./home-gags";
import { fractionDone } from "./look-now";

// A scratch vector reused every frame, so hopping creates no garbage.
const next = new Vector3();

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

/** What has changed `seconds` into a part that goes round and round (its `round`), laid over the rest. */
export function inRound(stage: KimiStage, seconds: number): KimiStage {
  const { round } = stage;
  if (!round || seconds < round.after) return stage;
  return withStep(stage, round, (seconds - round.after) % round.every);
}

/** A part of her action for someone who asked for less motion: its own calm version, if it has one. */
export const calmly = (stage: KimiStage): KimiStage => (stage.calm ? { ...stage, ...stage.calm, round: undefined } : stage);

/** How things stood as an action of hers ended. */
export interface AsItEnded {
  /** Where she was, if she was in her place. */
  readonly at: KimiStage["at"] | null;
  /** The last place she was at, or on her way to. */
  readonly goingTo: KimiStage["at"];
  /** What of his she had with her. */
  readonly has: KimiStage["takes"] | null;
  /** He's home. */
  readonly home: boolean;
}

/** What she still has to do after an action that's over: see `KimiAfter`. */
export function leftToDo({ after = [] }: KimiLook, { at, goingTo, has, home }: AsItEnded): KimiAfter[] {
  return after.filter(({ caught, takes, at: place }) => (!caught || home) && (takes === undefined || takes === has) && (at !== null || place !== goingTo));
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

/**
 * Where she is among the points she hops between, `seconds` into it:
 * standing at each for a while, then smoothly on to the next. Written into `out`.
 */
export function hopAt(hops: readonly Vec3[], seconds: number, visuals: Visuals, out: Vector3): Vector3 {
  const { stays, moves } = visuals.characters.kimi.hop;
  const each = stays + moves;
  const index = Math.floor(seconds / each);
  const along = Math.max(0, (seconds - index * each - stays) / moves);
  const [from, to] = [hops[index % hops.length]!, hops[(index + 1) % hops.length]!];
  return out.set(...from).lerp(next.set(...to), along * along * (3 - 2 * along));
}

/** Whether the ring light is on, `seconds` after she gets it going: off and on a few times, then on for good. */
export function flickerAt(seconds: number, visuals: Visuals): boolean {
  // On after an odd number of switches.
  return visuals.characters.kimi.flicker.filter((moment) => moment <= seconds).length % 2 === 1;
}
