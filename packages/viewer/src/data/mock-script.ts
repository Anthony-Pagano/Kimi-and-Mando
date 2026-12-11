// A made-up day for the mock source to play back, so the viewer can be built
// and watched without the simulation. It's data, not rules: it says what
// happens and when, and the player (mock-source.ts) just plays it.
//
// Rooms follow docs/design/needs-and-actions.md (showers in the bathroom,
// shifts away, and so on). Like the simulation, he stays where he is for an
// action he can do there (scrolling anywhere, filming in the living area).
// The words are invented for testing.

import type { KimiMoodName, MandoMoodName } from "../config/visuals";
import type {
  EpochMs,
  KimiActionName,
  MandoActionName,
  MandoLocation,
  WorldEvent,
  WorldState,
} from "@kimi-mando/shared";
import sampleWorld from "../../../../docs/design/protocol-samples/world.json";

/** A clock time on the script's day, "HH:MM", Sydney time. */
export type ClockTime = `${number}:${number}`;

/** Drops `at` from each kind of event separately (so each kind keeps its own fields). */
type WithoutTime<E> = E extends unknown ? Omit<E, "at"> : never;

/** A world event without its time: the player stamps the time when it plays. */
export type TimelessEvent = WithoutTime<WorldEvent>;

/** Mando starts an action, or tries to and is refused. */
export interface MandoBeat {
  readonly at: ClockTime;
  readonly who: "mando";
  readonly action: MandoActionName;
  readonly minutes: number;
  /** Where he does it ("away" for a shift or grocery run). For "anywhere" actions, where he already is. */
  readonly room: MandoLocation;
  /** Where he is when it ends, if somewhere else (home from a shift: the living area). */
  readonly endRoom?: MandoLocation;
  readonly thought: string;
  /** How he comes across (his face). Left out: as he was. */
  readonly mood?: MandoMoodName;
  /** What he says out loud; "" for nothing. */
  readonly speech: string;
  /** Events that happen when the action ends, like a post's payout. */
  readonly onFinish?: readonly TimelessEvent[];
  /**
   * Set when the world refuses the action: the reason. Then nothing happens
   * and nothing is said; only his thought is shown.
   */
  readonly rejected?: string;
  /** Real seconds this beat plays before the next, if not the usual (long actions that move about need longer). */
  readonly realSeconds?: number;
}

/** Kimi does something. `wait` is silent: only her thought. */
export interface KimiBeat {
  readonly at: ClockTime;
  readonly who: "kimi";
  readonly action: KimiActionName;
  /** How long it takes; 0 for `wait`. */
  readonly minutes: number;
  readonly thought: string;
  /** How she comes across (smoke or flame). Left out: as she was. */
  readonly mood?: KimiMoodName;
  /** Her words; "" for nothing. */
  readonly speech: string;
  /**
   * What became of her words, when they weren't simply said aloud: "written"
   * for a note, plan or content idea; "unheard" when Mando can't hear
   * (away or asleep). Left out means said aloud and heard.
   */
  readonly words?: "written" | "unheard";
  /** Set when the world refuses the action: the reason. Then only her thought is shown. */
  readonly rejected?: string;
  /** Real seconds this beat plays before the next, if not the usual. */
  readonly realSeconds?: number;
}

export type Beat = MandoBeat | KimiBeat;

/** Where the script's day starts: Mando asleep, before the first beat. */
export const MOCK_DAY_STARTS_AT: ClockTime = "06:30";

/** Minutes after midnight for a clock time: "07:30" → 450. */
export function clockMinutes(time: ClockTime): number {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

export const MINUTE_MS = 60_000;
export const DAY_MINUTES = 24 * 60;

/** Mando's beats where he actually does something (not the refused ones). */
function startedMandoBeats(script: readonly Beat[]): MandoBeat[] {
  return script.filter(
    (beat): beat is MandoBeat => beat.who === "mando" && beat.rejected === undefined,
  );
}

/**
 * Checks a script can be played: beats in time order within the day, no
 * character starting an action before their last one ends, and the day
 * ending with Mando asleep into the next morning, so it can loop. Returns the
 * problems found, or an empty list. These are checks on the script's data,
 * not on the world's rules.
 */
export function checkScript(script: readonly Beat[]): string[] {
  const problems: string[] = [];
  let previous = clockMinutes(MOCK_DAY_STARTS_AT);
  for (const beat of script) {
    const time = clockMinutes(beat.at);
    if (time <= previous || time >= DAY_MINUTES) {
      problems.push(`${beat.at}: beats must be in time order, after ${MOCK_DAY_STARTS_AT}, before midnight`);
    }
    previous = time;
  }

  // Each character's actions, end to end: none may start before the last ends.
  const kimiActions = script.filter(
    (beat) => beat.who === "kimi" && beat.action !== "wait" && beat.rejected === undefined,
  );
  for (const actions of [startedMandoBeats(script), kimiActions]) {
    for (let i = 1; i < actions.length; i++) {
      const before = actions[i - 1]!;
      const beat = actions[i]!;
      if (clockMinutes(beat.at) < clockMinutes(before.at) + before.minutes) {
        problems.push(`${beat.at}: ${beat.who}'s ${beat.action} starts before ${before.action} ends`);
      }
    }
  }

  for (const beat of script) {
    if (beat.who === "kimi" && beat.action === "wait" && (beat.minutes !== 0 || beat.speech !== "")) {
      problems.push(`${beat.at}: waiting takes no time and is silent`);
    } else if (!(beat.who === "kimi" && beat.action === "wait") && beat.minutes <= 0) {
      problems.push(`${beat.at}: ${beat.action} needs a length`);
    }
  }

  const mando = startedMandoBeats(script);
  const first = mando[0];
  const last = mando.at(-1);
  if (!first || last?.action !== "sleep") {
    problems.push("the day must end with Mando going to sleep");
  } else {
    const wakes = clockMinutes(last.at) + last.minutes - DAY_MINUTES;
    if (wakes <= clockMinutes(MOCK_DAY_STARTS_AT) || wakes > clockMinutes(first.at)) {
      problems.push("his last sleep must last past the day's start and end before his first action");
    }
  }
  return problems;
}

/**
 * The world when the script's day starts, at `MOCK_DAY_STARTS_AT` on the day
 * beginning at `midnight`. Mando is asleep in the bedroom from the night
 * before: the same sleep the script's last beat puts him into. The numbers
 * are the design's starting values (premise-and-world.md); the mock never
 * changes them. Expects a script that passes `checkScript`.
 */
/**
 * The backend's sample of a freshly made world
 * (docs/design/protocol-samples/world.json; a backend test keeps it
 * identical to the real starting world). The mock starts from it, so new
 * fields in the shared types reach the mock without being listed here. A JSON
 * file can't carry TypeScript's exact types (its "bedroom" reads as any
 * string), hence the one cast.
 */
const SAMPLE_WORLD = sampleWorld as unknown as WorldState;

/** The Sydney calendar date of a moment, written like "2026-12-09". */
function sydneyDate(at: EpochMs): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(at);
}

export function mockStartState(midnight: EpochMs, script: readonly Beat[] = MOCK_DAY): WorldState {
  const lastNight = startedMandoBeats(script).at(-1);
  if (lastNight?.action !== "sleep") throw new Error("The mock day must end with Mando asleep");
  const sleepStart = midnight + (clockMinutes(lastNight.at) - DAY_MINUTES) * MINUTE_MS;
  // Everything else (coins, needs, items, record…) comes from the backend's sample world.
  return {
    ...SAMPLE_WORLD,
    time: midnight + clockMinutes(MOCK_DAY_STARTS_AT) * MINUTE_MS,
    mando: {
      ...SAMPLE_WORLD.mando,
      location: "bedroom",
      activity: {
        action: "sleep",
        startedAt: sleepStart,
        endsAt: sleepStart + lastNight.minutes * MINUTE_MS,
      },
      // No shifts yet on the mock day's Sydney date (the mock never counts them up).
      shiftsToday: { date: sydneyDate(midnight), count: 0 },
    },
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
    mood: "calm",
    speech: "",
  },
  {
    at: "07:00",
    who: "kimi",
    action: "layOutWorkStuff",
    minutes: 15,
    thought: "Shirt, apron, name tag. If it's by the door he can't pretend he forgot.",
    speech: "Rise and shine in an hour, sleepyhead.",
    words: "unheard",
  },
  {
    at: "07:32",
    who: "mando",
    action: "postContent",
    minutes: 5,
    room: "bedroom",
    thought: "Did I post last night's video? Let's just post it now.",
    mood: "excited",
    speech: "",
    rejected: "He has no filmed video to post.",
  },
  {
    at: "07:35",
    who: "mando",
    action: "scrollPhone",
    minutes: 30,
    room: "bedroom",
    thought: "Just checking what happened overnight. Five minutes. Maybe twenty.",
    mood: "guilty",
    speech: "",
  },
  {
    at: "07:45",
    who: "kimi",
    action: "talkToMando",
    minutes: 5,
    thought: "He's been scrolling for ten minutes. Gently.",
    mood: "frustrated",
    speech: "Morning! Your work things are by the door. The shift starts at nine.",
  },
  {
    at: "08:05",
    who: "mando",
    action: "talkToKimi",
    minutes: 5,
    room: "bedroom",
    thought: "She laid out my clothes again. That's either sweet or a trap.",
    mood: "smug",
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
    mood: "bored",
    speech: "",
  },
  {
    at: "08:40",
    who: "kimi",
    action: "encourageOrPraise",
    minutes: 5,
    thought: "Showered and eating before nine. Tell him, don't make it a big deal.",
    mood: "calm",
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
    words: "written",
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
    mood: "smug",
    speech: "I'm home! And I'm not here. Gaming.",
  },
  {
    at: "13:30",
    who: "kimi",
    action: "talkToMando",
    minutes: 5,
    thought: "He's been staring at that screen for half an hour. Quick check-in.",
    mood: "frustrated",
    speech: "Hey, proud of you for the shift today!",
    rejected: "He's in the middle of a gaming marathon and can't hear her.",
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
    room: "livingArea",
    thought: "The camera's already set up. The universe wants this video.",
    speech: "Okay Kimi, your idea. If it flops, it's your fault.",
  },
  {
    at: "18:00",
    who: "mando",
    action: "postContent",
    minutes: 5,
    room: "livingArea",
    thought: "This is the one. I can feel it.",
    mood: "excited",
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
    mood: "excited",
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
    mood: "guilty",
    speech: "",
  },
  {
    at: "20:30",
    who: "kimi",
    action: "talkToMando",
    minutes: 5,
    thought: "Early night would help tomorrow. Suggest, don't push.",
    mood: "fed up",
    speech: "Big day done. Early night? You've got another shift tomorrow.",
  },
  {
    at: "20:40",
    who: "mando",
    action: "talkToKimi",
    minutes: 5,
    room: "livingArea",
    thought: "She's right, which is the annoying part.",
    mood: "guilty",
    speech: "Yeah, okay. After this. I mean it this time.",
  },
  {
    at: "21:00",
    who: "mando",
    action: "scrollPhone",
    minutes: 30,
    room: "livingArea",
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
    mood: "bored",
    speech: "Night, Kimi.",
  },
];
