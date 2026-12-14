// The words on the kitchen's neon sign (drawn by scene/neon-sign.ts): the
// time and what he's doing, or, while he's out, where he is and when he's
// back. From the moment they're evicted until he has moved out, the top line
// says that too. They come only from the state, his current action and the shown
// time: never from a thought, the week's luck, or what Kimi has hidden.

import type { EpochMs, MandoActionName, WorldState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { hourOf } from "../scene/daylight";
import { evictedWords } from "./rent-words";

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
 * say what for: that would tell that something is missing. Nor which hobby he's
 * at: its name can be so long that nobody could read the sign. The slider does (stops.ts).
 */
export const DOING_WORDS: Readonly<Record<MandoActionName, string>> = {
  workShift: "AT WORK",
  groceryRun: "SHOPPING",
  beachTrip: "at the beach",
  shoppingSpree: "shopping for fun",
  arcadeTrip: "at the arcade",
  hobbyTrip: "out for his hobby",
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
  editVideo: "editing a video",
  checkFollowerStats: "checking stats",
  research: "looking stuff up",
  practiseHobby: "practising",
  teachKimi: "teaching Kimi",
  requestItem: "placing an order",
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
  hobbyTrip: "off for his hobby",
};
/** On his way out, and the world doesn't say where to. */
const OFF = "going out";
const NOTHING = "doing nothing";
/** Out, and the world doesn't say for what. */
const SOMEWHERE = "OUT";
const EVICTED = "EVICTED";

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
  const evicted = evictedWords(mando) !== null;
  const now = clockOf(time, visuals);
  const clock = { top: evicted ? `${EVICTED} ${now}` : now, clock: true };
  if (location === "away" && inSight) return { ...clock, bottom: (activity && OFF_TO[activity.action]) ?? OFF, quiet: false };
  if (location === "away") {
    const where = activity ? DOING_WORDS[activity.action] : SOMEWHERE;
    const back = activity ? clockOf(activity.endsAt, visuals) : null;
    // With both lines needed, the bottom one says where he is too: "at work till 05:10".
    if (evicted) return { top: EVICTED, bottom: where.toLowerCase() + (back === null ? "" : ` till ${back}`), clock: false, quiet: false };
    return { top: where.toUpperCase(), bottom: back === null ? "" : `back at ${back}`, clock: false, quiet: false };
  }
  return {
    ...clock,
    bottom: activity ? DOING_WORDS[activity.action] : NOTHING,
    quiet: activity !== null && visuals.characters.mando.looks[activity.action].asleep === true,
  };
}
