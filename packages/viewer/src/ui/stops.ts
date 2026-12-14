// The stops on the slider back through the last game day: everything either
// of them set about doing, the rent, and an eviction. Made from the moments
// the page has kept (data/look-back.ts). Pure functions, so they're easy to
// test.

import type { EpochMs, KimiActionName, MandoActionName, WorldState } from "@kimi-mando/shared";
import type { LogEntry, Mind, Moment } from "../data/feed";
import { NAMES } from "./describe";
import { DOING_WORDS } from "./sign-words";

export interface Stop {
  /** The time of the world it's in: where the page goes. */
  readonly at: EpochMs;
  readonly kind: "mando" | "kimi" | "rent" | "evicted";
  /** "Mando is cooking". */
  readonly words: string;
  /** The turn that started it, whose words show there; null if nobody chose it. */
  readonly turn: Mind | null;
}

/** What she's doing, for each of her actions. Waiting is nothing, so it's no stop. */
const KIMI_DOING: Readonly<Record<Exclude<KimiActionName, "wait">, string>> = {
  talkToMando: "talking to Mando",
  encourageOrPraise: "cheering Mando on",
  leaveNote: "leaving a note",
  makePlan: "making a plan",
  prepareContentIdea: "thinking up a video for him",
  setUpCamera: "setting up the camera",
  layOutWorkStuff: "laying out his work things",
  prepMeal: "making him a meal",
  tidyApartment: "tidying up",
  guiltTrip: "guilt-tripping Mando",
  bringUpPastFailures: "bringing up past failures",
  hideController: "hiding the controller",
  hidePhone: "hiding his phone",
  playHisGame: "playing his game",
  danceAround: "dancing around",
  napOnHisBed: "napping on his bed",
};

/** The same for what he does for a hobby, with which one it is. */
const FOR_HIS_HOBBY: Partial<Readonly<Record<MandoActionName, string>>> = {
  practiseHobby: "practising",
  hobbyTrip: "out for",
  teachKimi: "teaching Kimi",
};

/** What he's doing, as the sign says it. The two he goes out for are in capitals there, not here. `hobby`: which one, if it's something for a hobby. */
function hisWords(action: MandoActionName, hobby?: string): string {
  const forHobby = FOR_HIS_HOBBY[action];
  if (forHobby && hobby) return `${forHobby} ${hobby}`;
  const words = DOING_WORDS[action];
  return words === words.toUpperCase() ? words.toLowerCase() : words;
}

/** What he's doing in this world: "Mando is cooking". */
export function doingWords({ mando: { activity } }: WorldState): string {
  return `${NAMES.mando} is ${activity ? hisWords(activity.action, activity.hobby) : "doing nothing"}`;
}

/** The stop an entry of the history makes, if it makes one. */
function stopFor(entry: LogEntry, at: EpochMs): Stop | null {
  if (entry.kind === "mind") {
    const { mind } = entry;
    // The turns say what they set about: the server sends no event for what they choose themselves.
    if (mind.response === null || mind.outcome !== "started") return null;
    if (mind.who === "mando") return { at, kind: "mando", words: `${NAMES.mando} is ${hisWords(mind.response.action, mind.response.topic)}`, turn: mind };
    const { action } = mind.response;
    return action === "wait" ? null : { at, kind: "kimi", words: `${NAMES.kimi} is ${KIMI_DOING[action]}`, turn: mind };
  }
  if (entry.kind !== "event") return null;
  const { event } = entry;
  if (event.type === "rentPaid") return { at, kind: "rent", words: `${NAMES.mando} paid the rent`, turn: null };
  if (event.type === "evicted") return { at, kind: "evicted", words: `${NAMES.mando} was evicted`, turn: null };
  // The one thing he does that he doesn't choose.
  if (event.type === "actionStarted" && event.action === "movingOut") return { at, kind: "mando", words: `${NAMES.mando} is ${hisWords("movingOut")}`, turn: null };
  return null;
}

/** Every stop in these moments, oldest first. */
export function stopsOf(moments: readonly Moment[]): Stop[] {
  return moments.flatMap(({ state, log }) => log.flatMap((entry) => stopFor(entry, state.time) ?? []));
}
