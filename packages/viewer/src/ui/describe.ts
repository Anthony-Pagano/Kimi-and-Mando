// Plain words for what happened: the times, names and sentences the bubbles
// and the history panel show. Pure functions, so they're easy to test.

import type { LuckEventName, WorldEvent, WorldState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { Mind, Words } from "../data/feed";

export const NAMES = { mando: "Mando", kimi: "Kimi" } as const;

/** The words that keep their capitals. */
const CAPITALS: Readonly<Record<string, string>> = { ...NAMES, tv: "TV" };

/** "scrollPhone" → "scroll phone", "talkToMando" → "talk to Mando": an action's name in plain words. */
export function actionWords(name: string): string {
  const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(" ");
  return words.map((word) => CAPITALS[word] ?? word).join(" ");
}

/** The things he does for a hobby, with which one: "practise lock picking". The action's name alone would only say "hobby". */
const FOR_A_HOBBY: Readonly<Record<string, (hobby: string) => string>> = {
  practiseHobby: (hobby) => `practise ${hobby}`,
  hobbyTrip: (hobby) => `go out for ${hobby}`,
  teachKimi: (hobby) => `teach ${NAMES.kimi} ${hobby}`,
};

/** What a turn asked for, in plain words. */
function askedWords({ action, topic }: { readonly action: string; readonly topic?: string | undefined }): string {
  const words = FOR_A_HOBBY[action];
  return words && topic !== undefined && topic.trim() !== "" ? words(topic.trim()) : actionWords(action);
}

/** One for each time zone: making one takes far longer than using it, and the history asks for hundreds at once. */
const clocks = new Map<string, Intl.DateTimeFormat>();

/** A time as the apartment's clock shows it, with the day: "Wed 14:05". */
export function clockTime(at: number, timeZone: string): string {
  const clock = clocks.get(timeZone) ?? new Intl.DateTimeFormat("en-AU", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  clocks.set(timeZone, clock);
  const parts = clock.formatToParts(at);
  const part = (type: string): string => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("hour")}:${part("minute")}`;
}

/** What became of a line of speech, as a short tag. */
export const WORDS_TAG: Readonly<Record<Words, string>> = {
  aloud: "said",
  written: "wrote",
  unheard: "unheard",
};

/** What just happened to him, as a sentence. It never says "luck", as he never hears it either. */
const LUCK_WORDS: Readonly<Record<LuckEventName, string>> = {
  findsMoneyInCouch: "Mando found money in the couch",
  friendPaysBackDebt: "A friend paid Mando back",
  sellsOldItemOnline: "Mando sold something old online",
  scratchieWin: "Mando won on a scratchie",
  giftMoneyFromFamily: "Mando's family sent him money",
  taxRefund: "Mando got a tax refund",
  parkingFine: "Mando got a parking fine",
  crackedPhoneScreen: "Mando's phone screen cracked",
  surprisePhoneBill: "Mando got a surprise phone bill",
};

/** "1 coin", "12 coins". */
export const count = (number: number, one: string): string => `${number.toLocaleString("en-AU")} ${one}${number === 1 ? "" : "s"}`;

/** What he said about something he looked up, and Kimi's answer, to go after `what`. Whoever said nothing is left out. */
function talkWords(what: string, words: string, kimi: string): string {
  const his = words.trim() === "" ? "" : `: “${words}”`;
  const hers = kimi.trim() === "" ? "" : `${his === "" ? "." : ""} ${NAMES.kimi}: “${kimi}”`;
  return `${what}${his}${hers}`;
}

/** One world event as a sentence. An event this viewer doesn't know yet still gets its name. */
export function eventWords(event: WorldEvent): string {
  switch (event.type) {
    case "actionStarted":
      return `Mando started to ${actionWords(event.action)} (${event.minutes} min)`;
    case "actionFinished":
      return `Mando finished: ${actionWords(event.action)}`;
    case "kimiActionStarted":
      return `Kimi started: ${actionWords(event.action)}`;
    case "kimiActionFinished":
      return `Kimi finished: ${actionWords(event.action)}`;
    case "itemFound":
      return `Mando found the ${actionWords(event.item)}${event.caughtKimi ? ", and worked out Kimi hid it" : ""}`;
    case "newWeek":
      return `A new week: Kimi's points are back to ${event.points}`;
    case "statsChecked":
      return `Followers: ${event.followers} (${event.gained >= 0 ? "+" : ""}${event.gained})`;
    case "contentPosted":
      return `Video posted, “${event.video.title}”: ${event.outcome}, ${count(event.coins, "coin")}, ${count(event.followers, "follower")}`;
    case "videoResult":
      return `How “${event.video.title}” did: ${event.views === null ? "" : `${count(event.views, "view")}, `}${event.outcome}, ${count(event.coins, "coin")}`;
    case "videosAllDied":
      return `Mando's last ${event.count} videos all died`;
    case "videoFilmed":
      return `Mando made a video: “${event.video.title}”`;
    case "filmingFailed":
      return "The footage was no good, so there's no video";
    case "videoRefused":
      return `Instagram wouldn't take “${event.video.title}”: ${event.reason}`;
    case "uploadFailed":
      return `“${event.video.title}” didn't go up: the upload failed`;
    case "videoSent":
      return `Mando posted “${event.video.title}”. It's on its way up`;
    case "videoUp":
      return `“${event.video.title}” is up on Instagram`;
    case "videoEdited":
      return `Mando changed “${event.was}”${event.was === event.video.title ? "" : `. Now it's “${event.video.title}”`}`;
    case "videoLeftAlone":
      return `Mando went through “${event.video.title}” and left it as it was`;
    case "videoBinned":
      return `Mando binned “${event.video.title}”`;
    case "topicRated":
      return `Mando looked up ${event.topic}${event.about ? ` (${event.about})` : ""}: ${event.score} out of 10${event.reason.trim() === "" ? "" : `. “${event.reason}”`}`;
    case "researchFailed":
      return event.why === "noInternet" ? `Mando tried to look up ${event.topic}, but the internet was down` : `Mando looked up ${event.topic} and found nothing good`;
    case "interestKept":
      return talkWords(`Mando is into ${event.topic} now${event.instead ? `, and gave up ${event.instead} for it` : ""}`, event.words, event.kimi);
    case "interestPassed":
      return talkWords(`Mando nearly got into ${event.topic}, but left it`, event.words, event.kimi);
    case "interestFaded":
      return `Mando has lost interest in ${event.topic}`;
    case "hobbyStarted":
      return `Mando has a hobby now: ${event.topic}`;
    case "hobbyLevel":
      return `Mando ${event.up ? `got better at ${event.topic}: level` : `let ${event.topic} slide: back to level`} ${event.level}, “${event.name}”`;
    case "itemAsked":
      return `Mando ordered something for ${event.hobby}: “${event.words}”, for ${count(event.price, "coin")}`;
    case "itemArrived":
      return `Mando's new thing for ${event.hobby} is here: “${event.words}”`;
    case "itemNotMade":
      return `What Mando ordered for ${event.hobby} didn't work out: “${event.words}”. He has his ${count(event.price, "coin")} back`;
    case "rentPaid":
      return `Rent paid: ${count(event.rent, "coin")}. He has ${event.coinsLeft} left`;
    case "evicted":
      return `Evicted: he couldn't pay the rent. It cost him ${count(event.coinsTaken, "coin")}${event.followersLost === 0 ? "" : ` and ${count(event.followersLost, "follower")}`}`;
    case "luckEvent":
      return `${LUCK_WORDS[event.name] ?? "Something happened to Mando"}: ${event.coins < 0 ? "−" : "+"}${count(Math.abs(event.coins), "coin")}`;
    default: {
      // A kind newer than this viewer, or one the history leaves out (its week's luck): its name in plain words.
      const type: string = (event as { type: string }).type;
      const words = actionWords(type);
      return words.charAt(0).toUpperCase() + words.slice(1);
    }
  }
}

/** The parts of a turn worth showing: the thought, the speech if any, and what happened to the action. */
export interface TurnWords {
  readonly thought: string;
  /** The line and what became of it; null when nothing was said. */
  readonly speech: { readonly text: string; readonly words: Words } | null;
  /** "scroll phone", the action asked for. */
  readonly action: string;
  /** Why the world refused the action; null when it went ahead. */
  readonly refused: string | null;
}

/**
 * The words of a turn, or null when the turn had no usable answer: the AI
 * call failed or its reply was garbled (then `mind.reason` says what went wrong).
 */
export function turnWords(mind: Mind): TurnWords | null {
  if (mind.response === null) return null;
  const { thought, speech } = mind.response;
  return {
    thought,
    speech: mind.words !== null && speech.trim() !== "" ? { text: speech, words: mind.words } : null,
    action: askedWords(mind.response),
    // Anything but "started" means the action didn't happen (refused now; the world may add others).
    refused: mind.outcome !== "started" ? (mind.reason ?? "not possible right now") : null,
  };
}

/**
 * The world's reasons for refusing a turn that are written for their AIs
 * ("you", or an action's name in code), each with what the audience reads
 * instead. The rest of them already read well.
 */
const PLAIN_REASONS: readonly (readonly [reason: RegExp, plain: string])[] = [
  [/^Mando is busy with .* won't listen .*$/, "He's busy and won't listen."],
  [/^Mando is busy with .*$/, "He's still busy with something else."],
  [/^Choose how long to .*$/, "He didn't decide how long."],
  [/^Say which video to .*$/, "He didn't say which video."],
  [/^Say what to look up.*$/, "He didn't say what to look up."],
  [/^Say which hobby.*$/, "He didn't say which hobby."],
  [/^A topic is a few words: .*$/, "That's too long to look up."],
  // He looked it up before: when, and what he thought of it, stay.
  [/ To do it anyway, .*$/, ""],
  [/^(\w+ always takes|\w+ must last|Lengths must be) .*$/, "It can't be done in that time."],
  [/^(Not enough coins:) \w+/, "$1 it"],
  [/^You've been talking a while.*$/, "They've talked enough for now."],
  [/^You chose to talk to Kimi but .*$/, "He didn't say anything."],
  // Hers.
  [/^You're busy with .*$/, "She's still busy with something else."],
  [/^(Not enough points:) \w+ (costs \d+), you have/, "$1 it $2, she has"],
  [/^Waiting is silent: .*$/, "She can't say something and wait in silence."],
  [/^\w+ needs words: .*$/, "She didn't put it into words."],
  [/^Mando's home: talk to him .*$/, "Mando's home, so she can just tell him."],
  [/^He already has your idea; .*$/, "He already has her idea."],
  [/\byour idea is for\b/, "her idea is for"],
];

/** Why the world refused a turn, in words for the audience. */
export function refusalWords(reason: string): string {
  const plain = PLAIN_REASONS.find(([pattern]) => pattern.test(reason));
  if (plain) return reason.replace(...plain);
  // A reason we don't know: at least no names in code ("filmContent").
  return reason.replace(/\b[a-z]+[A-Z]\w*/g, actionWords);
}

/** Why a turn had no usable answer, in words for the audience (`mind.reason` is for the author: what the AI service said, or which part of the reply was wrong). */
export const noAnswerWords = (mind: Mind): string => (mind.outcome === "invalid" ? "the AI's reply was garbled" : "the AI couldn't be reached");

/** Why nobody heard a line, as a short tag. `state` is the world as the turn arrived. */
export function unheardWords(mind: Mind, state: WorldState, visuals: Visuals): string {
  const { location, activity } = state.mando;
  // She's always home and awake: his line went unheard because his turn was refused.
  if (mind.who === "mando") return "not said";
  // He's only just going: he's still in the room, or on his way to the door.
  if (location === "away") return activity?.startedAt === mind.at ? "he's leaving" : "he's out";
  if (activity && visuals.characters.mando.looks[activity.action].asleep) return "he's asleep";
  // Refused for something else (no points left, say), she never said it, though he'd have heard.
  const deaf = mind.outcome === "started" || /\b(busy with|can't hear)\b/.test(mind.reason ?? "");
  return deaf ? "he's busy" : "not said";
}
