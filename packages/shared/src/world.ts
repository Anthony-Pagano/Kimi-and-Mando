// The world state: everything the simulation knows at one moment.
// See docs/design/premise-and-world.md and docs/design/needs-and-actions.md.
//
// Every field is `readonly`: the simulation never changes a state in place.
// Each update builds a new state, so old states stay intact for logs and tests.

/** A moment in time: milliseconds since 1 January 1970, UTC (what Date.now() returns). */
export type EpochMs = number;

/** The four rooms of the apartment. */
export type Room = "livingArea" | "bedroom" | "bathroom" | "kitchen";

/** Where Mando is: in a room, or out of the apartment (a shift, a grocery run, or an outing for fun). */
export type MandoLocation = Room | "away";

/** Where an item is: in a room, carried by Mando, or hidden by Kimi. */
export type ItemLocation = Room | "withMando" | "hidden";

/** The items whose location matters (Kimi can hide them). */
export type ItemName = "controller" | "phone";

/**
 * Mando's needs, each from 0 to 100.
 * Hunger, cleanliness and energy: 100 = fully satisfied.
 * Boredom: 0 = content, 100 = unbearable.
 */
export interface Needs {
  readonly hunger: number;
  readonly cleanliness: number;
  readonly energy: number;
  readonly boredom: number;
}

/** Mando's actions (docs/design/needs-and-actions.md). */
export const MANDO_ACTIONS = [
  "workShift",
  "lateNightGrind",
  "filmContent",
  "gamingMarathon",
  "sleep",
  "deepClean",
  "groceryRun",
  /** Three outings, just for fun: they cost money or energy and earn nothing. */
  "beachTrip",
  "shoppingSpree",
  "arcadeTrip",
  "eatFromFridge",
  "cookMeal",
  "orderTakeout",
  "shower",
  "scrollPhone",
  "watchTv",
  "nap",
  "postContent",
  "checkFollowerStats",
  "doDishes",
  "talkToKimi",
  "searchForItem",
  /** The food floor: free, only when the fridge is empty and he can't afford groceries. */
  "eatInstantNoodles",
  /** Forced after an eviction; never his choice. */
  "movingOut",
] as const;

/** One of Mando's actions. */
export type MandoActionName = (typeof MANDO_ACTIONS)[number];

/**
 * Asking to do an action. `minutes` is needed for actions whose length Mando
 * chooses (like sleep, 360 to 540) and left out for fixed-length ones.
 */
export interface ActionRequest {
  readonly action: MandoActionName;
  readonly minutes?: number;
}

/** Kimi's help that an action of Mando's is using up. */
export interface Boosts {
  /** She set up the camera: filming costs less energy and is more fun. */
  readonly camera?: boolean;
  /** He's filming her content idea. */
  readonly idea?: boolean;
  /** He's eating a meal she prepped. */
  readonly preppedMeal?: boolean;
}

/** The action Mando is in the middle of. It can't be interrupted. */
export interface Activity {
  readonly action: MandoActionName;
  readonly startedAt: EpochMs;
  readonly endsAt: EpochMs;
  readonly boosts?: Boosts;
}

/** Everything about Mando the world tracks. */
export interface MandoState {
  readonly location: MandoLocation;
  /** What he's doing right now, or null when idle. Asleep = doing sleep or a nap. */
  readonly activity: Activity | null;
  /** When he last woke from sleep (not a nap), for morning grogginess. Null before the first sleep. */
  readonly wokeAt: EpochMs | null;
  /** Pizza shifts started on a Sydney date ("2026-12-16"); the shop gives only so many a day. */
  readonly shiftsToday: { readonly date: string; readonly count: number };
  /** Evicted, and the forced moving-out action starts as soon as he's free. */
  readonly movingOutPending: boolean;
  readonly needs: Needs;
  /** 0 to 100: how sure he is that "it'll work itself out". */
  readonly belief: number;
}

/** Mando's content and followers. */
export interface ContentStats {
  /** Videos filmed but not posted yet. */
  readonly unpostedVideos: number;
  readonly followers: number;
  /** Followers when he last checked his stats, so the next check can compare. */
  readonly followersAtLastCheck: number;
  /** How many of the unposted videos were filmed from Kimi's content idea. */
  readonly ideaVideos: number;
}

/**
 * Kimi's actions (docs/design/needs-and-actions.md, "Kimi"). "Observe Mando"
 * and "think or reflect" aren't separate choices: every turn already shows her
 * his situation and asks for a thought. `wait` is her free choice.
 */
export const KIMI_ACTIONS = [
  "wait",
  "talkToMando",
  "encourageOrPraise",
  "leaveNote",
  "makePlan",
  "prepareContentIdea",
  "setUpCamera",
  "layOutWorkStuff",
  "prepMeal",
  "tidyApartment",
  "guiltTrip",
  "bringUpPastFailures",
  "hideController",
  "hidePhone",
  // Just for fun, and only while he's out.
  "playHisGame",
  "danceAround",
  "napOnHisBed",
] as const;

/** One of Kimi's actions. */
export type KimiActionName = (typeof KIMI_ACTIONS)[number];

/**
 * Asking to do one of Kimi's actions. `words` is her speech: said aloud for
 * most actions, or the written note, plan or idea for the writing ones.
 */
export interface KimiRequest {
  readonly action: KimiActionName;
  readonly words: string;
}

/** The action Kimi is in the middle of. */
export interface KimiActivity {
  readonly action: KimiActionName;
  readonly startedAt: EpochMs;
  readonly endsAt: EpochMs;
  readonly words: string;
}

/** Everything about Kimi the world tracks. She has no needs; her limit is points. */
export interface KimiState {
  /** Points left this week. Mando never sees them. */
  readonly points: number;
  readonly activity: KimiActivity | null;
}

/** Help Kimi has left for Mando, waiting to be seen or used. */
export interface KimiHelp {
  /** A note for when he gets home. */
  readonly note: string | null;
  /** Her plan, shown to him for the rest of the Sydney day it was made. */
  readonly plan: { readonly text: string; readonly madeAt: EpochMs } | null;
  /** A content idea, until he films it. */
  readonly contentIdea: string | null;
  /** The camera is set up for his next filming session. */
  readonly cameraSetUp: boolean;
  /** His work clothes are laid out by the door, until his next shift. */
  readonly workStuffLaidOut: boolean;
}

/** How a posted video did. */
export type ContentOutcome = "flop" | "decent" | "viral";

/** Something that happened, for logs and (later) for waking the agents up. */
/**
 * Things that just happen to Mando (economy-and-luck.md, "Luck events"). He never
 * hears the word "luck": to him each one is just something that happened.
 */
export const LUCK_EVENTS = [
  "findsMoneyInCouch",
  "friendPaysBackDebt",
  "sellsOldItemOnline",
  "scratchieWin",
  "giftMoneyFromFamily",
  "taxRefund",
  "parkingFine",
  "crackedPhoneScreen",
  "surprisePhoneBill",
] as const;
export type LuckEventName = (typeof LUCK_EVENTS)[number];

/** Each Monday the week is rolled as one of these. */
export type LuckWeek = "typical" | "spike" | "drought";

/** This week's luck. Hidden from both agents: they only meet the events. */
export interface LuckState {
  readonly week: LuckWeek;
  /** Positive luck paid out this week, which stops at the weekly cap. */
  readonly positiveThisWeek: number;
  /** Events rolled for later today (or this week, for a spike), not happened yet. */
  readonly scheduled: readonly { readonly at: EpochMs; readonly name: LuckEventName }[];
}

export type WorldEvent =
  | {
      readonly type: "actionStarted";
      readonly at: EpochMs;
      readonly action: MandoActionName;
      readonly minutes: number;
    }
  | { readonly type: "actionFinished"; readonly at: EpochMs; readonly action: MandoActionName }
  | {
      readonly type: "kimiActionStarted";
      readonly at: EpochMs;
      readonly action: KimiActionName;
      readonly words: string;
    }
  | {
      readonly type: "kimiActionFinished";
      readonly at: EpochMs;
      readonly action: KimiActionName;
      readonly words: string;
    }
  | {
      readonly type: "itemFound";
      readonly at: EpochMs;
      readonly item: ItemName;
      /** True if he found it by searching, false if he stumbled on it. */
      readonly searching: boolean;
      /** He worked out that Kimi hid it. */
      readonly caughtKimi: boolean;
    }
  /** The weekly rent deadline passed: Kimi's points reset. */
  | { readonly type: "newWeek"; readonly at: EpochMs; readonly points: number }
  /** Rent was taken at the deadline. */
  | { readonly type: "rentPaid"; readonly at: EpochMs; readonly rent: number; readonly coinsLeft: number }
  /** This week's luck was rolled (for the log and the audience; neither agent is told). */
  | { readonly type: "luckWeekRolled"; readonly at: EpochMs; readonly week: LuckWeek }
  /** Something just happened to him: coins gained, or (negative) a cost. */
  | { readonly type: "luckEvent"; readonly at: EpochMs; readonly name: LuckEventName; readonly coins: number }
  /** He couldn't pay: every coin went as back rent, and he has to move out. */
  | { readonly type: "evicted"; readonly at: EpochMs; readonly coinsTaken: number; readonly followersLost: number }
  | {
      readonly type: "statsChecked";
      readonly at: EpochMs;
      readonly followers: number;
      /** Followers gained since the previous check. */
      readonly gained: number;
    }
  | {
      readonly type: "contentPosted";
      readonly at: EpochMs;
      readonly outcome: ContentOutcome;
      readonly coins: number;
      readonly followers: number;
    };

/** The fridge, counted in meals. Prepped meals are ones Kimi made ready to eat. */
export interface Fridge {
  readonly meals: number;
  readonly preppedMeals: number;
}

/** The apartment itself. Mess runs from 0 (spotless) to 100 (filthy). */
export interface Apartment {
  readonly mess: number;
  readonly fridge: Fridge;
}

/** The whole world at one moment. */
export interface WorldState {
  /** The current game time. */
  readonly time: EpochMs;
  /** Mando's money. Only he can earn it. */
  readonly coins: number;
  /**
   * 0 to 1: their overall track record (economy-and-luck.md, "Baseline").
   * Drives luck, Kimi's points and Mando's persuadability. Mando never sees it.
   */
  readonly fortune: number;
  readonly mando: MandoState;
  readonly kimi: KimiState;
  readonly help: KimiHelp;
  readonly apartment: Apartment;
  readonly items: Readonly<Record<ItemName, ItemLocation>>;
  readonly content: ContentStats;
  /** The running scoreboard: "Weeks survived: 7 · Evictions: 3". */
  readonly record: { readonly weeksSurvived: number; readonly evictions: number };
  readonly luck: LuckState;
}
