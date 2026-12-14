// A made-up day for the mock source to play back, so the viewer can be built
// and watched without the simulation. It's data, not rules: it says what
// happens and when, and the player (mock-source.ts) just plays it.
//
// Rooms follow docs/design/needs-and-actions.md (showers in the bathroom,
// shifts away, and so on). Like the simulation, he stays where he is for an
// action he can do there (scrolling anywhere, filming in the living area).
// The words are invented for testing.
//
// A beat can also change the world, as the simulation would: coins, the
// apartment, Kimi's help and where the phone and controller are. These are
// written out by hand (the mock never works them out), and the day must end
// the world as it found it, so it can loop for ever without drifting.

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

/**
 * Parts of the world a beat sets, as plain values (not "add 5"). Each part
 * named replaces just that part: `items: { controller: "hidden" }` leaves the phone where it was.
 */
export interface StatePatch {
  readonly coins?: number;
  readonly apartment?: { readonly mess?: number; readonly fridge?: Partial<WorldState["apartment"]["fridge"]> };
  /** Her plan's time is when the change is made, so only its words are written here. */
  readonly help?: Partial<Omit<WorldState["help"], "plan">> & { readonly plan?: { readonly text: string } | null };
  readonly items?: Partial<WorldState["items"]>;
}

/** What a beat changes: when its action starts, and when it finishes. */
export interface BeatChanges {
  readonly atStart?: StatePatch;
  readonly atFinish?: StatePatch;
}

/** The world with a patch's parts set, at the moment `at`. */
export function applyPatch(state: WorldState, patch: StatePatch, at: EpochMs): WorldState {
  const { plan, ...help } = patch.help ?? {};
  return {
    ...state,
    ...(patch.coins === undefined ? {} : { coins: patch.coins }),
    apartment: {
      ...state.apartment,
      ...(patch.apartment?.mess === undefined ? {} : { mess: patch.apartment.mess }),
      fridge: { ...state.apartment.fridge, ...patch.apartment?.fridge },
    },
    help: { ...state.help, ...help, ...(plan === undefined ? {} : { plan: plan && { ...plan, madeAt: at } }) },
    items: { ...state.items, ...patch.items },
  };
}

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
  /** Set when he eats a meal Kimi prepped. */
  readonly preppedMeal?: true;
  /** Events that happen when the action ends, like a post's payout. */
  readonly onFinish?: readonly TimelessEvent[];
  /**
   * Set when the world refuses the action: the reason. Then nothing happens
   * and nothing is said; only his thought is shown.
   */
  readonly rejected?: string;
  /** Real seconds this beat plays before the next, if not the usual (long actions that move about need longer). */
  readonly realSeconds?: number;
  /** Real seconds his action plays over, if that's longer than until the next beat: one where Kimi only thinks something meanwhile. */
  readonly playsOver?: number;
  /** Changes to the world this beat makes (the mock's stand-in for the rules): see `StatePatch`. */
  readonly set?: BeatChanges;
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
  /** Set when the world refuses the action: the reason. Then nothing happens, and what she'd have said goes unheard. */
  readonly rejected?: string;
  /** Real seconds this beat plays before the next, if not the usual. */
  readonly realSeconds?: number;
  /** Changes to the world this beat makes (the mock's stand-in for the rules): see `StatePatch`. */
  readonly set?: BeatChanges;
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
    if (beat.who === "kimi" && beat.action === "wait" && (beat.minutes !== 0 || beat.speech !== "" || beat.set)) {
      problems.push(`${beat.at}: waiting takes no time, is silent and changes nothing`);
    } else if (beat.rejected !== undefined && beat.set) {
      problems.push(`${beat.at}: a refused action changes nothing`);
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
  if (problems.length === 0) problems.push(...loopDrift(script, mockStartState(0, script)));
  return problems;
}

/** Each change in the day, at the minute after midnight it happens (past 1440 for ones after midnight). */
function dayChanges(script: readonly Beat[]): { minute: number; patch: StatePatch }[] {
  const changes: { minute: number; patch: StatePatch }[] = [];
  for (const beat of script) {
    if (beat.rejected !== undefined || !beat.set) continue;
    const start = clockMinutes(beat.at);
    if (beat.set.atStart) changes.push({ minute: start, patch: beat.set.atStart });
    if (beat.set.atFinish) changes.push({ minute: start + beat.minutes, patch: beat.set.atFinish });
  }
  // Sorting keeps beats that change things at the same minute in script order.
  return changes.sort((a, b) => a.minute - b.minute);
}

/** The parts of the world a patch can set, flattened to "items.phone" and so on, for comparing. */
function patchedParts(state: WorldState): Map<string, unknown> {
  const parts = new Map<string, unknown>([
    ["coins", state.coins],
    ["apartment.mess", state.apartment.mess],
  ]);
  for (const [name, value] of Object.entries(state.apartment.fridge)) parts.set(`apartment.fridge.${name}`, value);
  for (const [name, value] of Object.entries(state.help)) parts.set(`help.${name}`, value);
  for (const [name, value] of Object.entries(state.items)) parts.set(`items.${name}`, value);
  return parts;
}

/**
 * What the day's changes leave different from how the day started, one line
 * each (none for a day that can loop). A controller hidden and never found
 * would be hidden the next morning too, but shown in his hands.
 */
export function loopDrift(script: readonly Beat[], start: WorldState): string[] {
  const end = dayChanges(script).reduce((state, change) => applyPatch(state, change.patch, start.time), start);
  const before = patchedParts(start);
  const problems: string[] = [];
  for (const [part, value] of patchedParts(end)) {
    if (JSON.stringify(value) !== JSON.stringify(before.get(part))) {
      problems.push(`${part} starts the day as ${JSON.stringify(before.get(part))} but ends it as ${JSON.stringify(value)}`);
    }
  }
  return problems;
}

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

/**
 * The world when the script's day starts, at `MOCK_DAY_STARTS_AT` on the day
 * beginning at `midnight`. Mando is asleep in the bedroom from the night
 * before: the same sleep the script's last beat puts him into. The numbers
 * are the backend's starting world, as last night left them: the changes of
 * the beats from his last sleep on are already made (Kimi hid his phone
 * while he slept). Expects a script that passes `checkScript`.
 */
export function mockStartState(midnight: EpochMs, script: readonly Beat[] = MOCK_DAY): WorldState {
  const lastNight = startedMandoBeats(script).at(-1);
  if (lastNight?.action !== "sleep") throw new Error("The mock day must end with Mando asleep");
  const sleepStart = midnight + (clockMinutes(lastNight.at) - DAY_MINUTES) * MINUTE_MS;
  // Last night's changes, made on the backend's sample world.
  const lastNightStarts = clockMinutes(lastNight.at);
  const sinceBed = dayChanges(script).filter((change) => change.minute >= lastNightStarts);
  const asLeft = sinceBed.reduce((state, change) => applyPatch(state, change.patch, midnight + (change.minute - DAY_MINUTES) * MINUTE_MS), SAMPLE_WORLD);
  // Everything else (needs, record…) comes from the sample world as it is.
  return {
    ...asLeft,
    time: midnight + clockMinutes(MOCK_DAY_STARTS_AT) * MINUTE_MS,
    mando: {
      ...asLeft.mando,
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
    set: { atFinish: { help: { workStuffLaidOut: true } } },
  },
  {
    at: "07:32",
    who: "mando",
    action: "postContent",
    minutes: 5,
    room: "bedroom",
    thought: "Where's my phone? Did I post last night's video? Let's just post it now.",
    mood: "excited",
    speech: "",
    rejected: "He has no filmed video to post.",
  },
  {
    at: "07:33",
    who: "kimi",
    action: "talkToMando",
    minutes: 5,
    // The page opens here (`mock.opens` in visuals.ts), so both of them say the other's name, and soon.
    realSeconds: 9,
    thought: "I hid his phone. No scrolling in bed today.",
    mood: "calm",
    speech: "Morning, Mando! Your work things are by the door.",
  },
  {
    // A round of the flat: bedroom, kitchen, living area, where it turns up.
    at: "07:35",
    who: "mando",
    action: "searchForItem",
    minutes: 30,
    room: "bedroom",
    endRoom: "livingArea",
    thought: "It was right here. Phones don't just walk off.",
    mood: "guilty",
    speech: "Kimi? Have you seen my phone?",
    onFinish: [{ type: "itemFound", item: "phone", searching: true, caughtKimi: false }],
    realSeconds: 18,
    playsOver: 54,
    // Back in his hand, and he's turned the place over looking.
    set: { atFinish: { items: { phone: "withMando" }, apartment: { mess: 24 } } },
  },
  {
    // He's off to the kitchen.
    at: "07:45",
    who: "kimi",
    action: "wait",
    minutes: 0,
    realSeconds: 18,
    thought: "The fridge? Cold. Very cold.",
    speech: "",
  },
  {
    // And on to the living area.
    at: "07:55",
    who: "kimi",
    action: "wait",
    minutes: 0,
    realSeconds: 18,
    thought: "Warmer. He's nearly got it. Act surprised.",
    speech: "",
  },
  {
    at: "08:05",
    who: "mando",
    action: "talkToKimi",
    minutes: 5,
    room: "livingArea",
    thought: "Under the couch cushion. And she laid out my clothes again. That's either sweet or a trap.",
    mood: "smug",
    speech: "Yeah, yeah. I saw. I'm getting up. Spiritually.",
  },
  {
    at: "08:10",
    who: "mando",
    action: "shower",
    minutes: 15,
    room: "bathroom",
    // Longer than usual: time to walk there, and to be seen washing.
    realSeconds: 24,
    thought: "Shower thoughts are basically free content ideas.",
    speech: "",
  },
  {
    at: "08:30",
    who: "mando",
    action: "eatFromFridge",
    minutes: 15,
    room: "kitchen",
    // Longer than usual: he goes by the fridge first.
    realSeconds: 32,
    thought: "There's a box with a blue lid in here. The breakfast of champions who are running late.",
    mood: "bored",
    speech: "",
    // The meal Kimi prepped last night.
    preppedMeal: true,
    set: { atStart: { apartment: { fridge: { preppedMeals: 0 } } } },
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
    // Time to stop for the clothes she laid out, without hurrying.
    realSeconds: 34,
    thought: "Four hours of smiling at customers. Rent's rent, I guess.",
    speech: "Fine. One shift. But I'm filming something when I get back.",
    // He goes in the clothes she laid out, and reads her note when he's back. Four hours' pay (made up, like all the mock's numbers).
    set: { atStart: { help: { workStuffLaidOut: false } }, atFinish: { coins: 45, help: { note: null } } },
  },
  {
    at: "09:10",
    who: "kimi",
    action: "makePlan",
    minutes: 30,
    thought: "Shift, food, film, bed. Four things. Even he can do four things.",
    speech: "Today: your shift, a proper lunch, one good video, bed by eleven.",
    words: "written",
    set: { atFinish: { help: { plan: { text: "Today: your shift, a proper lunch, one good video, bed by eleven." } } } },
  },
  {
    at: "09:40",
    who: "kimi",
    action: "prepareContentIdea",
    minutes: 30,
    thought: "If he's going to film anyway, let's make it a good one.",
    speech: "Idea: 'a sloth reviews fast food at normal speed'. Film it in one take.",
    words: "written",
    set: { atFinish: { help: { contentIdea: "Idea: 'a sloth reviews fast food at normal speed'. Film it in one take." } } },
  },
  {
    // Her own fun, three times while he's out: each long enough to see the best of it, for she has to get there first.
    at: "10:10",
    who: "kimi",
    action: "playHisGame",
    minutes: 30,
    realSeconds: 34,
    thought: "Nobody's home. One level. Just to see what all the fuss is about.",
    speech: "",
  },
  {
    at: "10:40",
    who: "kimi",
    action: "leaveNote",
    minutes: 5,
    thought: "He'll walk in starving and head for the couch. The kitchen table, then.",
    speech: "Welcome home! Eat something before you sit down. The camera's yours tonight.",
    words: "written",
    set: { atFinish: { help: { note: "Welcome home! Eat something before you sit down. The camera's yours tonight." } } },
  },
  {
    at: "10:45",
    who: "kimi",
    action: "napOnHisBed",
    minutes: 30,
    realSeconds: 36,
    thought: "I'm only lying down to check that the pillow works.",
    speech: "",
  },
  {
    at: "11:15",
    who: "kimi",
    action: "tidyApartment",
    minutes: 60,
    thought: "Dishes again. He'll never notice, which is sort of the point.",
    speech: "",
    set: { atFinish: { apartment: { mess: 16 } } },
  },
  {
    at: "12:15",
    who: "kimi",
    action: "danceAround",
    minutes: 30,
    realSeconds: 34,
    thought: "Clean floor, nobody looking. This is what it's for.",
    speech: "",
  },
  {
    // Done, with time to get to the front door before he's back at 12:50 (time runs on as fast as while she danced).
    at: "12:45",
    who: "kimi",
    action: "wait",
    minutes: 0,
    realSeconds: 10,
    thought: "All done. He'll be home any minute. Not that I'm counting.",
    speech: "",
  },
  {
    at: "12:52",
    who: "mando",
    action: "eatInstantNoodles",
    minutes: 10,
    room: "kitchen",
    // Longer than usual: he's only just in through the front door, and he makes them before he eats them.
    realSeconds: 28,
    thought: "Three minutes to cook, two to eat. Efficiency.",
    speech: "I'm home! Lunch, then I'm not here.",
    set: { atFinish: { apartment: { mess: 18 } } },
  },
  {
    at: "13:05",
    who: "mando",
    action: "gamingMarathon",
    minutes: 110,
    room: "livingArea",
    thought: "Earned it. Nobody talk to me for two hours.",
    mood: "smug",
    speech: "Gaming. Do not disturb.",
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
    set: { atFinish: { help: { cameraSetUp: true } } },
  },
  {
    // A round of every room: long enough to see him at work in each, not just walking.
    at: "15:00",
    who: "mando",
    action: "deepClean",
    minutes: 60,
    room: "livingArea",
    thought: "Camera's ready and the place looks like a crime scene. Can't film in this.",
    mood: "bored",
    speech: "Fine. FINE. Cleaning montage.",
    realSeconds: 64,
    set: { atFinish: { apartment: { mess: 6 } } },
  },
  {
    at: "16:00",
    who: "mando",
    action: "filmContent",
    minutes: 120,
    room: "livingArea",
    thought: "The camera's already set up. The universe wants this video.",
    speech: "Okay Kimi, your idea. If it flops, it's your fault.",
    set: { atStart: { help: { contentIdea: null, cameraSetUp: false } } },
  },
  {
    at: "16:30",
    who: "kimi",
    action: "hideController",
    minutes: 5,
    thought: "While he's busy. No controller, no gaming till two in the morning.",
    speech: "",
    set: { atFinish: { items: { controller: "hidden" } } },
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
    onFinish: [{ type: "contentPosted", video: { filmedAt: 0, title: "Me and my fridge" }, outcome: "dead", coins: 1, followers: 2 }],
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
    // Longer than usual: he goes by the fridge first.
    realSeconds: 30,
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
    minutes: 40,
    room: "livingArea",
    thought: "One episode. Then I'm a responsible adult.",
    mood: "guilty",
    speech: "",
  },
  {
    at: "19:40",
    who: "kimi",
    action: "guiltTrip",
    minutes: 5,
    thought: "One episode, he said. That was two episodes ago.",
    mood: "frustrated",
    speech: "No, no, watch your show. I only tidied the whole flat while you were out.",
  },
  {
    // Something from that episode, looked up at his desk. He's still at it when she says her bit about an early night.
    at: "19:52",
    who: "mando",
    action: "research",
    minutes: 45,
    room: "bedroom",
    realSeconds: 38,
    playsOver: 45,
    thought: "There was a telescope in that episode. Do stars have names? Who names them? Can I?",
    mood: "excited",
    speech: "Going to the desk. For science.",
    onFinish: [
      { type: "topicRated", topic: "stargazing", about: "what you can see from a city", score: 8, reason: "You lie on your back in the dark and it counts as a hobby." },
      { type: "interestKept", topic: "stargazing", words: "I'm a stargazer now, Kimi. You do it lying down. LYING DOWN.", kimi: "It's outside, though. You did see that part?", instead: "sourdough" },
    ],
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
    // On the phone till it comes, then eating it on the couch.
    at: "20:50",
    who: "mando",
    action: "orderTakeout",
    minutes: 30,
    room: "livingArea",
    thought: "Dinner was hours ago. Dumplings are a love language.",
    mood: "guilty",
    speech: "",
    set: { atStart: { coins: 30 }, atFinish: { apartment: { mess: 12 } } },
  },
  {
    // Those two from the evening's video, counted again.
    at: "21:20",
    who: "mando",
    action: "checkFollowerStats",
    minutes: 5,
    room: "livingArea",
    thought: "One look at the numbers. Be kind, numbers.",
    speech: "",
    onFinish: [{ type: "statsChecked", followers: 100, gained: 2 }],
  },
  {
    at: "21:25",
    who: "mando",
    action: "scrollPhone",
    minutes: 30,
    room: "livingArea",
    thought: "Bedtime scroll. Two new followers. That's basically a fan club.",
    speech: "",
  },
  {
    at: "21:40",
    who: "kimi",
    action: "bringUpPastFailures",
    minutes: 5,
    thought: "I hate saying it. But he has to hear it before midnight, not after.",
    mood: "fed up",
    speech: "Last time you scrolled till two, you slept through your shift. We both know how that week ended.",
  },
  {
    at: "21:58",
    who: "mando",
    action: "searchForItem",
    minutes: 30,
    room: "livingArea",
    thought: "One quick game before bed. Where is the controller? It was RIGHT THERE.",
    mood: "smug",
    speech: "Kimi. Where's the controller.",
    onFinish: [{ type: "itemFound", item: "controller", searching: true, caughtKimi: true }],
    realSeconds: 54,
    set: { atFinish: { items: { controller: "livingArea" }, apartment: { mess: 20 } } },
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
    // The plan was for today. (The world keeps it, though it counts for nothing tomorrow; the day has to end as it began.)
    set: { atStart: { help: { plan: null } } },
  },
  {
    at: "22:45",
    who: "kimi",
    action: "prepMeal",
    minutes: 30,
    // Longer than usual: from the fridge to the island and back.
    realSeconds: 30,
    thought: "He'll be late tomorrow and eat nothing. A box with a lid, then. He can manage a lid.",
    mood: "calm",
    speech: "",
    set: { atFinish: { apartment: { fridge: { preppedMeals: 1 } } } },
  },
  {
    // He can't hear her asleep, and she says nothing: the phone just isn't there in the morning.
    at: "23:30",
    who: "kimi",
    action: "hidePhone",
    minutes: 5,
    thought: "No phone in bed tomorrow. He'll find it, and he'll be up by then.",
    speech: "",
    set: { atFinish: { items: { phone: "hidden" } } },
  },
];
