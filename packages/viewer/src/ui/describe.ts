// Plain words for what happened: the times, names and sentences the bubbles
// and the history panel show. Pure functions, so they're easy to test.

import type { WorldEvent } from "@kimi-mando/shared";
import type { Mind, Words } from "../data/feed";

export const NAMES = { mando: "Mando", kimi: "Kimi" } as const;

/** "scrollPhone" → "scroll phone": an action's name in plain words. */
export function actionWords(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
}

/** A time as the apartment's clock shows it, with the day: "Wed 14:05". */
export function clockTime(at: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const part = (type: string): string => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("hour")}:${part("minute")}`;
}

/** What became of a line of speech, as a short tag. */
export const WORDS_TAG: Readonly<Record<Words, string>> = {
  aloud: "said",
  written: "wrote",
  unheard: "unheard",
};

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
      return `Video posted: ${event.outcome}, ${event.coins} coins, ${event.followers} followers`;
    default: {
      // Newer kinds from the world (rent paid, evicted, luck…): their name in plain words.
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
  const { thought, speech, action } = mind.response;
  return {
    thought,
    speech: mind.words !== null && speech.trim() !== "" ? { text: speech, words: mind.words } : null,
    action: actionWords(action),
    // Anything but "started" means the action didn't happen (refused now; the world may add others).
    refused: mind.outcome !== "started" ? (mind.reason ?? "not possible right now") : null,
  };
}
