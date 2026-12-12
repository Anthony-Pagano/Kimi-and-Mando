// The words on the kitchen's neon sign (drawn by scene/neon-sign.ts): the
// time and what he's doing, or, while he's out, where he is and when he's
// back. They come only from the state, his current action and the shown
// time: never from a thought, the week's luck, or what Kimi has hidden.

import type { EpochMs, MandoActionName, WorldState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { hourOf } from "../scene/daylight";

export interface SignWords {
  readonly top: string;
  /** Empty if there's nothing true to add. */
  readonly bottom: string;
  /** The top line is the time, which goes on by itself. */
  readonly clock: boolean;
  /** He's asleep: the sign turns itself down. */
  readonly quiet: boolean;
}

/**
 * Each of his actions, short enough for the sign. The first line (in capitals) for the
 * ones he goes out for, the second for the rest. While he searches, it doesn't
 * say what for: that would tell that something is missing.
 */
export const DOING_WORDS: Readonly<Record<MandoActionName, string>> = {
  workShift: "AT WORK",
  groceryRun: "SHOPPING",
  beachTrip: "at the beach",
  shoppingSpree: "shopping for fun",
  arcadeTrip: "at the arcade",
  lateNightGrind: "working late",
  filmContent: "filming a video",
  gamingMarathon: "gaming",
  sleep: "asleep",
  deepClean: "cleaning up",
  eatFromFridge: "having a bite",
  cookMeal: "cooking",
  orderTakeout: "getting takeout",
  shower: "in the shower",
  scrollPhone: "on his phone",
  watchTv: "watching TV",
  nap: "napping",
  postContent: "posting a video",
  checkFollowerStats: "checking stats",
  doDishes: "doing dishes",
  talkToKimi: "talking to Kimi",
  searchForItem: "searching",
  eatInstantNoodles: "eating noodles",
  movingOut: "moving out",
};
/**
 * For the world he's away the moment he sets off. Until he's out of the
 * door, the sign says where he's off to: "AT WORK" would be plainly wrong
 * with him still in the kitchen.
 */
const OFF_TO: Partial<Readonly<Record<MandoActionName, string>>> = {
  workShift: "off to work",
  groceryRun: "off shopping",
  beachTrip: "off to the beach",
  shoppingSpree: "off to the shops",
  arcadeTrip: "off to the arcade",
};
/** On his way out, and the world doesn't say where to. */
const OFF = "going out";
const NOTHING = "doing nothing";
/** Out, and the world doesn't say for what. */
const SOMEWHERE = "OUT";

/** A time on the apartment's clock, "17:05". */
export function clockOf(time: EpochMs, visuals: Visuals): string {
  // The hour comes as a fraction: to the nearest second first, or 17:20 could end up a hair under it.
  const minutes = Math.floor(Math.round(hourOf(time, visuals.history.timeZone) * 3600) / 60);
  const two = (value: number): string => String(value).padStart(2, "0");
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
}

/** What the sign says about this world, at the shown time. `inSight`: he's still on the screen. */
export function signWords({ mando }: WorldState, time: EpochMs, inSight: boolean, visuals: Visuals): SignWords {
  const { location, activity } = mando;
  if (location === "away" && inSight) {
    return { top: clockOf(time, visuals), bottom: (activity && OFF_TO[activity.action]) ?? OFF, clock: true, quiet: false };
  }
  if (location === "away") {
    return { top: activity ? DOING_WORDS[activity.action].toUpperCase() : SOMEWHERE, bottom: activity ? `back at ${clockOf(activity.endsAt, visuals)}` : "", clock: false, quiet: false };
  }
  return {
    top: clockOf(time, visuals),
    bottom: activity ? DOING_WORDS[activity.action] : NOTHING,
    clock: true,
    quiet: activity !== null && visuals.characters.mando.looks[activity.action].asleep === true,
  };
}
