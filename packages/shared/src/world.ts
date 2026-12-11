// The world state: everything the simulation knows at one moment.
// See docs/design/premise-and-world.md and docs/design/needs-and-actions.md.
//
// Every field is `readonly`: the simulation never changes a state in place.
// Each update builds a new state, so old states stay intact for logs and tests.

/** A moment in time: milliseconds since 1 January 1970, UTC (what Date.now() returns). */
export type EpochMs = number;

/** The four rooms of the apartment. */
export type Room = "livingArea" | "bedroom" | "bathroom" | "kitchen";

/** Where Mando is: in a room, or out of the apartment (a shift or grocery run). */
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

/**
 * Mando's actions (docs/design/needs-and-actions.md). "Talk to Kimi" and
 * "search for a missing item" arrive with Kimi in step 4.
 */
export const MANDO_ACTIONS = [
  "workShift",
  "lateNightGrind",
  "filmContent",
  "gamingMarathon",
  "sleep",
  "deepClean",
  "groceryRun",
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

/** The action Mando is in the middle of. It can't be interrupted. */
export interface Activity {
  readonly action: MandoActionName;
  readonly startedAt: EpochMs;
  readonly endsAt: EpochMs;
}

/** Everything about Mando the world tracks. */
export interface MandoState {
  readonly location: MandoLocation;
  /** What he's doing right now, or null when idle. Asleep = doing sleep or a nap. */
  readonly activity: Activity | null;
  /** When he last woke from sleep (not a nap), for morning grogginess. Null before the first sleep. */
  readonly wokeAt: EpochMs | null;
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
}

/** How a posted video did. */
export type ContentOutcome = "flop" | "decent" | "viral";

/** Something that happened, for logs and (later) for waking the agents up. */
export type WorldEvent =
  | {
      readonly type: "actionStarted";
      readonly at: EpochMs;
      readonly action: MandoActionName;
      readonly minutes: number;
    }
  | { readonly type: "actionFinished"; readonly at: EpochMs; readonly action: MandoActionName }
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
  readonly apartment: Apartment;
  readonly items: Readonly<Record<ItemName, ItemLocation>>;
  readonly content: ContentStats;
}
