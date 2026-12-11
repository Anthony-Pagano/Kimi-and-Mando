// A made-up day for the mock source to play back, so the viewer can be built
// and watched without the simulation. It's data, not rules: it says what
// happens and when, and the player (mock-source.ts) just plays it.
//
// Rooms follow docs/design/needs-and-actions.md (showers in the bathroom,
// shifts away, and so on); the words are invented for testing.

import type {
  EpochMs,
  KimiActionName,
  MandoActionName,
  MandoLocation,
  WorldEvent,
  WorldState,
} from "@kimi-mando/shared";

/** A clock time on the script's day, "HH:MM", Sydney time. */
export type ClockTime = `${number}:${number}`;

/** Drops `at` from each kind of event separately (so each kind keeps its own fields). */
type WithoutTime<E> = E extends unknown ? Omit<E, "at"> : never;

/** A world event without its time: the player stamps the time when it plays. */
export type TimelessEvent = WithoutTime<WorldEvent>;

/** Mando starts an action. */
export interface MandoBeat {
  readonly at: ClockTime;
  readonly who: "mando";
  readonly action: MandoActionName;
  readonly minutes: number;
  /** Where he does it ("away" for a shift or grocery run). */
  readonly room: MandoLocation;
  /** Where he is when it ends, if somewhere else (home from a shift: the living area). */
  readonly endRoom?: MandoLocation;
  readonly thought: string;
  /** What he says out loud; "" for nothing. */
  readonly speech: string;
  /** Events that happen when the action ends, like a post's payout. */
  readonly onFinish?: readonly TimelessEvent[];
}

/** Kimi does something. `wait` is silent: only her thought. */
export interface KimiBeat {
  readonly at: ClockTime;
  readonly who: "kimi";
  readonly action: KimiActionName;
  /** How long it takes; 0 for `wait`. */
  readonly minutes: number;
  readonly thought: string;
  /** Her words: said aloud, or written for a note, plan or idea; "" for nothing. */
  readonly speech: string;
}

export type Beat = MandoBeat | KimiBeat;

/** Where the script's day starts: Mando asleep, before the first beat. */
export const MOCK_DAY_STARTS_AT: ClockTime = "06:30";

/** Minutes after midnight for a clock time: "07:30" → 450. */
export function clockMinutes(time: ClockTime): number {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

const MINUTE_MS = 60_000;

/**
 * The world when the script's day starts, at `MOCK_DAY_STARTS_AT` on the day
 * beginning at `midnight`. Mando is asleep in the bedroom from the night
 * before: the same sleep the script's last beat puts him into. The numbers
 * are the design's starting values (premise-and-world.md); the mock never
 * changes them.
 */
export function mockStartState(midnight: EpochMs, script: readonly Beat[] = MOCK_DAY): WorldState {
  const lastNight = script.findLast((beat) => beat.who === "mando");
  if (lastNight?.action !== "sleep") throw new Error("The mock day must end with Mando asleep");
  const sleepStart = midnight + (clockMinutes(lastNight.at) - 24 * 60) * MINUTE_MS;
  return {
    time: midnight + clockMinutes(MOCK_DAY_STARTS_AT) * MINUTE_MS,
    coins: 30,
    fortune: 0.5,
    mando: {
      location: "bedroom",
      activity: {
        action: "sleep",
        startedAt: sleepStart,
        endsAt: sleepStart + lastNight.minutes * MINUTE_MS,
      },
      wokeAt: null,
      needs: { hunger: 60, cleanliness: 60, energy: 90, boredom: 45 },
      belief: 60,
    },
    kimi: { points: 50, activity: null },
    help: {
      note: null,
      plan: null,
      contentIdea: null,
      cameraSetUp: false,
      workStuffLaidOut: false,
    },
    apartment: { mess: 20, fridge: { meals: 6, preppedMeals: 0 } },
    items: { controller: "livingArea", phone: "withMando" },
    content: { unpostedVideos: 0, followers: 100, followersAtLastCheck: 100, ideaVideos: 0 },
  };
}

/** The day, in time order. It ends with Mando going to bed, so it can loop. */
export const MOCK_DAY: readonly Beat[] = [
  {
    at: "06:45",
    who: "kimi",
    action: "wait",
    minutes: 0,
    thought: "He'll be up soon. Shift today. Clothes first, then the nudge.",
    speech: "",
  },
  {
    at: "07:00",
    who: "kimi",
    action: "layOutWorkStuff",
    minutes: 15,
    thought: "Shirt, apron, name tag. If it's by the door he can't pretend he forgot.",
    speech: "",
  },
  {
    at: "07:35",
    who: "mando",
    action: "scrollPhone",
    minutes: 30,
    room: "bedroom",
    thought: "Just checking what happened overnight. Five minutes. Maybe twenty.",
    speech: "",
  },
  {
    at: "07:45",
    who: "kimi",
    action: "talkToMando",
    minutes: 5,
    thought: "He's been scrolling for ten minutes. Gently.",
    speech: "Morning! Your work things are by the door. The shift starts at nine.",
  },
  {
    at: "08:05",
    who: "mando",
    action: "talkToKimi",
    minutes: 5,
    room: "bedroom",
    thought: "She laid out my clothes again. That's either sweet or a trap.",
    speech: "Yeah, yeah. I saw. I'm getting up. Spiritually.",
  },
  {
    at: "08:10",
    who: "mando",
    action: "shower",
    minutes: 15,
    room: "bathroom",
    thought: "Shower thoughts are basically free content ideas.",
    speech: "",
  },
  {
    at: "08:30",
    who: "mando",
    action: "eatFromFridge",
    minutes: 15,
    room: "kitchen",
    thought: "Cold leftovers. The breakfast of champions who are running late.",
    speech: "",
  },
  {
    at: "08:40",
    who: "kimi",
    action: "encourageOrPraise",
    minutes: 5,
    thought: "Showered and eating before nine. Tell him, don't make it a big deal.",
    speech: "Look at you, up and fed. Today's going to be a good one.",
  },
  {
    at: "08:50",
    who: "mando",
    action: "workShift",
    minutes: 240,
    room: "away",
    endRoom: "livingArea",
    thought: "Four hours of smiling at customers. Rent's rent, I guess.",
    speech: "Fine. One shift. But I'm filming something when I get back.",
  },
  {
    at: "10:00",
    who: "kimi",
    action: "prepareContentIdea",
    minutes: 30,
    thought: "If he's going to film anyway, let's make it a good one.",
    speech: "Idea: 'a sloth reviews fast food at normal speed'. Film it in one take.",
  },
  {
    at: "11:30",
    who: "kimi",
    action: "tidyApartment",
    minutes: 60,
    thought: "Dishes again. He'll never notice, which is sort of the point.",
    speech: "",
  },
  {
    at: "12:55",
    who: "mando",
    action: "gamingMarathon",
    minutes: 180,
    room: "livingArea",
    thought: "Earned it. Nobody talk to me for three hours.",
    speech: "I'm home! And I'm not here. Gaming.",
  },
  {
    at: "14:30",
    who: "kimi",
    action: "setUpCamera",
    minutes: 15,
    thought: "Ring light on, lens wiped. Filming should feel easy tonight.",
    speech: "",
  },
  {
    at: "16:00",
    who: "mando",
    action: "filmContent",
    minutes: 120,
    room: "bedroom",
    thought: "The camera's already set up. The universe wants this video.",
    speech: "Okay Kimi, your idea. If it flops, it's your fault.",
  },
  {
    at: "18:00",
    who: "mando",
    action: "postContent",
    minutes: 5,
    room: "bedroom",
    thought: "This is the one. I can feel it.",
    speech: "Posted! Go, little video, go.",
    onFinish: [{ type: "contentPosted", outcome: "flop", coins: 1, followers: 2 }],
  },
  {
    at: "18:05",
    who: "kimi",
    action: "wait",
    minutes: 0,
    thought: "A flop. Don't say it. Let him have the evening.",
    speech: "",
  },
  {
    at: "18:15",
    who: "mando",
    action: "cookMeal",
    minutes: 30,
    room: "kitchen",
    thought: "Two followers. That's two people. That's basically a crowd.",
    speech: "",
  },
  {
    at: "18:50",
    who: "mando",
    action: "doDishes",
    minutes: 15,
    room: "kitchen",
    thought: "Why are there so few dishes? Did they wash themselves?",
    speech: "",
  },
  {
    at: "19:10",
    who: "mando",
    action: "watchTv",
    minutes: 60,
    room: "livingArea",
    thought: "One episode. Then I'm a responsible adult.",
    speech: "",
  },
  {
    at: "20:30",
    who: "kimi",
    action: "talkToMando",
    minutes: 5,
    thought: "Early night would help tomorrow. Suggest, don't push.",
    speech: "Big day done. Early night? You've got another shift tomorrow.",
  },
  {
    at: "20:40",
    who: "mando",
    action: "talkToKimi",
    minutes: 5,
    room: "livingArea",
    thought: "She's right, which is the annoying part.",
    speech: "Yeah, okay. After this. I mean it this time.",
  },
  {
    at: "21:00",
    who: "mando",
    action: "scrollPhone",
    minutes: 30,
    room: "bedroom",
    thought: "Bedtime scroll. Checking if the video blew up. It did not.",
    speech: "",
  },
  {
    at: "22:30",
    who: "mando",
    action: "sleep",
    minutes: 540,
    room: "bedroom",
    thought: "Tomorrow-me can deal with tomorrow.",
    speech: "Night, Kimi.",
  },
];
