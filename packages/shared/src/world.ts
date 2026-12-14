// The world state: everything the simulation knows at one moment.
// See docs/design/premise-and-world.md and docs/design/needs-and-actions.md.
//
// Every field is `readonly`: the simulation never changes a state in place.
// Each update builds a new state, so old states stay intact for logs and tests.

import type { Interests, VideoAbout } from "./interests";
import type { Workshop } from "./workshop";
import type { ShotList } from "./shot-list";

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
  /** Reopening one of his videos at the desk: to change it, leave it or bin it. */
  "editVideo",
  "checkFollowerStats",
  /** Looking something up in the real world, at his desk (docs/design/interests.md). */
  "research",
  /** Three things to do for a hobby of his, each from a higher level (docs/design/hobbies.md). */
  "practiseHobby",
  "hobbyTrip",
  "teachKimi",
  /** Asking for something that goes with a hobby, at his desk. */
  "requestItem",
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
  /** Only for posting and editing: which of his drafts, counting from 1. Not needed when he has just one. */
  readonly video?: number;
  /** For research, which needs it: what to look up. And for the things he does for a hobby: which one. */
  readonly topic?: string;
  /** Only for research: what exactly about it. */
  readonly about?: string;
  /** Only for research: he knows he has tried it before, and wants to anyway. */
  readonly again?: boolean;
}

/** Kimi's help that an action of Mando's is using up. */
export interface Boosts {
  /** She set up the camera: filming costs less energy and is more fun. */
  readonly camera?: boolean;
  /** Her content idea, which he's filming. */
  readonly idea?: string;
  /** He's eating a meal she prepped. */
  readonly preppedMeal?: boolean;
}

/** The action Mando is in the middle of. It can't be interrupted. */
export interface Activity {
  readonly action: MandoActionName;
  readonly startedAt: EpochMs;
  readonly endsAt: EpochMs;
  readonly boosts?: Boosts;
  /** Which of his hobbies, if it's something he does for one. */
  readonly hobby?: string;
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

/** What he has just filmed, until he has written the video. */
export interface Footage {
  readonly filmedAt: EpochMs;
  /** How messy it was around him: the video is drawn the same way. */
  readonly mess: number;
  /** The idea Kimi gave him for it, in her words. */
  readonly kimisIdea: string | null;
}

/** A video he has written and can post. `filmedAt` is also what tells it from the others. */
export interface Draft {
  readonly filmedAt: EpochMs;
  readonly mess: number;
  readonly fromKimisIdea: boolean;
  /** What it's about, in a sentence or two of his own. Missing for a video from before this was kept. */
  readonly idea?: string;
  readonly list: ShotList;
  /** When he chose to post it; missing while it's a draft. */
  readonly postedAt?: EpochMs;
  /** Why Instagram wouldn't take it, until he changes it. Worded to start with "it". */
  readonly refused?: string;
  /** He has been back over it at his desk, whatever he did with it. */
  readonly lookedOver?: true;
  /** The video of his that this one is too much like. Only a warning: he can post it anyway. */
  readonly tooMuchLike?: VideoName;
  /** Something he looked up that it's about. */
  readonly about?: VideoAbout;
}

/** Which of his drafts he's editing, and since when. */
export interface Editing {
  readonly filmedAt: EpochMs;
  readonly since: EpochMs;
}

/** What a live game knows about Instagram. Making and uploading a video happens outside the world, which only holds what it needs to. */
export interface LiveInstagram {
  /** Checked and on their way up, oldest first. Each has its `postedAt`, which tells it from the others. */
  readonly goingUp: readonly Draft[];
  /** Whether he can post right now. */
  readonly working: boolean;
  /** How many he posted on the last Sydney day he did (YYYY-MM-DD). */
  readonly sent: { readonly date: string; readonly count: number };
}

/** Which video an event is about. */
export interface VideoName {
  readonly filmedAt: EpochMs;
  readonly title: string;
}

/** One of his videos that people can see. In a live game it's on Instagram, and its numbers are the real ones. */
export interface PostedVideo extends Pick<Draft, "filmedAt" | "idea" | "list" | "about"> {
  /** When he posted it, which tells it from the others. */
  readonly postedAt: EpochMs;
  /** When it went up, by the world's clock or the real one, whichever is later. In a live game it had to be made and uploaded first. */
  readonly upAt: EpochMs;
  /** The latest from Instagram; null while there are none, and always in a practice game. */
  readonly views: number | null;
  readonly likes: number | null;
  /** How it did, once that's decided. It never changes after that. */
  readonly result: ContentOutcome | null;
  /** When that was, in a live game. */
  readonly settledAt?: EpochMs;
  /** He has thought over how it did, whether or not he wrote anything down. */
  readonly noted?: true;
}

/** Mando's content and followers. */
export interface ContentStats {
  readonly footage: Footage | null;
  /** Oldest first. */
  readonly drafts: readonly Draft[];
  /** The one he's posting, from the moment he starts until it's up or refused. */
  readonly posting: Draft | null;
  /** The draft he has open, from the moment he sits down until what he did with it is settled. It stays in `drafts`. */
  readonly editing: Editing | null;
  /** Null in a practice game, where the dice say how a post does. It's one or the other from the start, for good. */
  readonly live: LiveInstagram | null;
  /** His latest videos that are up, and every one without a result yet. Oldest first. */
  readonly posted: readonly PostedVideo[];
  /** Coins from videos since the last rent deadline, which stop at a cap. */
  readonly earnedThisWeek: number;
  /** How many of his latest results in a row were dead. */
  readonly deadInARow: number;
  /** In a live game, the account's real count. */
  readonly followers: number;
  /** Followers when he last checked his stats, so the next check can compare. */
  readonly followersAtLastCheck: number;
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

/** How a posted video did, worst first. */
export const CONTENT_OUTCOMES = ["dead", "eh", "decent", "big", "viral"] as const;
export type ContentOutcome = (typeof CONTENT_OUTCOMES)[number];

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
  /** He has written the video he filmed: it's a draft now. */
  | { readonly type: "videoFilmed"; readonly at: EpochMs; readonly video: VideoName }
  /** He couldn't make a video of what he filmed. */
  | { readonly type: "filmingFailed"; readonly at: EpochMs }
  /** It didn't pass the check, so it was never posted, and he has it back. `reason` starts with "it". */
  | { readonly type: "videoRefused"; readonly at: EpochMs; readonly video: VideoName; readonly reason: string }
  /** It couldn't go up through no fault of its own. He has it back as it was. */
  | { readonly type: "uploadFailed"; readonly at: EpochMs; readonly video: VideoName }
  /** Only in a live game: it passed the check, and is being made and uploaded. */
  | { readonly type: "videoSent"; readonly at: EpochMs; readonly video: VideoName }
  /** Only in a live game: it's on Instagram now. */
  | { readonly type: "videoUp"; readonly at: EpochMs; readonly video: VideoName }
  /** He changed a draft. `was` is its title before. */
  | { readonly type: "videoEdited"; readonly at: EpochMs; readonly video: VideoName; readonly was: string }
  /** He went through a draft and left it as it was. */
  | { readonly type: "videoLeftAlone"; readonly at: EpochMs; readonly video: VideoName }
  | { readonly type: "videoBinned"; readonly at: EpochMs; readonly video: VideoName }
  /** He looked something up and made up his mind about it. The score and the reason are private, like a thought: for the audience, never for Kimi. */
  | { readonly type: "topicRated"; readonly at: EpochMs; readonly topic: string; readonly about?: string; readonly score: number; readonly reason: string }
  /** He looked something up and got nowhere. */
  | { readonly type: "researchFailed"; readonly at: EpochMs; readonly topic: string; readonly why: "noInternet" | "nothingGood" }
  /** It's on his list now. `words` is what he said out loud to Kimi, `kimi` her answer ("" for nothing), `instead` what he gave up for it. */
  | { readonly type: "interestKept"; readonly at: EpochMs; readonly topic: string; readonly words: string; readonly kimi: string; readonly instead?: string }
  /** He wanted it on his list, and after hearing Kimi he left it. */
  | { readonly type: "interestPassed"; readonly at: EpochMs; readonly topic: string; readonly words: string; readonly kimi: string }
  /** He hasn't touched it for so long that it's off his list. */
  | { readonly type: "interestFaded"; readonly at: EpochMs; readonly topic: string }
  /** He has stuck with an interest for long enough to call it a hobby. */
  | { readonly type: "hobbyStarted"; readonly at: EpochMs; readonly topic: string }
  /** He has asked for something that goes with a hobby, and paid for it. */
  | { readonly type: "itemAsked"; readonly at: EpochMs; readonly hobby: string; readonly level: number; readonly words: string; readonly price: number }
  /** It's in his flat. */
  | { readonly type: "itemArrived"; readonly at: EpochMs; readonly hobby: string; readonly level: number; readonly words: string }
  /** It couldn't be made, or the author turned it down: he has his coins back. */
  | { readonly type: "itemNotMade"; readonly at: EpochMs; readonly hobby: string; readonly words: string; readonly price: number }
  /** He's at another level of a hobby: better than before, or worse as he has let it slide. */
  | { readonly type: "hobbyLevel"; readonly at: EpochMs; readonly topic: string; readonly level: number; readonly name: string; readonly up: boolean }
  | {
      readonly type: "actionStarted";
      readonly at: EpochMs;
      readonly action: MandoActionName;
      readonly minutes: number;
      /** Which of his hobbies, if it's something he does for one. */
      readonly hobby?: string;
    }
  | { readonly type: "actionFinished"; readonly at: EpochMs; readonly action: MandoActionName; readonly hobby?: string }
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
      /** Followers gained since the previous check. In a live game it can be less than 0. */
      readonly gained: number;
      /** Only in a live game: the latest numbers of his videos that have any, oldest first. */
      readonly videos?: readonly { readonly video: VideoName; readonly views: number; readonly likes: number | null }[];
    }
  /** Only in a live game: how a video did, two days after it went up. */
  | {
      readonly type: "videoResult";
      readonly at: EpochMs;
      readonly video: VideoName;
      readonly outcome: ContentOutcome;
      readonly coins: number;
      /** It would have paid more, but his videos have paid all they can this week. */
      readonly capped?: true;
      /** Null if Instagram never had any numbers for it. */
      readonly views: number | null;
      readonly likes: number | null;
    }
  /** His latest `count` videos were all dead. Said once for each time that happens. */
  | { readonly type: "videosAllDied"; readonly at: EpochMs; readonly count: number }
  /** Only in a practice game: it's up, and the dice have said how it did. */
  | {
      readonly type: "contentPosted";
      readonly at: EpochMs;
      readonly video: VideoName;
      readonly outcome: ContentOutcome;
      readonly coins: number;
      /** As for `videoResult`. */
      readonly capped?: true;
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
  readonly interests: Interests;
  /** The things that go with his hobbies. Missing in a game without anyone to make them. Viewers only get the ones that are in the flat. */
  readonly workshop?: Workshop;
  /** The running scoreboard: "Weeks survived: 7 · Evictions: 3". */
  readonly record: { readonly weeksSurvived: number; readonly evictions: number };
  readonly luck: LuckState;
}
