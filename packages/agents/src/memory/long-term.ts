// Long-term memory: the big moments and the weekly reflections, kept for good.
// See docs/design/memory.md. Short-term memory fades; this doesn't, so an
// eviction from weeks ago can still come up. Only a prompt's view of it is
// capped (DIALS.memory.longTermShown and reflectionsShown).
//
// Each agent's long-term memory is built only from what that agent experienced:
// Kimi is never told that Mando worked out she hid something.

import type { ContentOutcome, EpochMs, WorldEvent, WorldState } from "@kimi-mando/shared";
import { DIALS, isBig, toSydneyTime } from "@kimi-mando/sim";
import { eventForKimi, eventForMando } from "../brain/describe-event";
import type { MemoryEntry } from "./short-term";

/** A 2 to 3 sentence look back at one week, in the agent's own words. */
export interface Reflection {
  /** The week it looks back on, counting from 1. */
  readonly week: number;
  readonly at: EpochMs;
  readonly text: string;
}

/** A big moment. Routine ones (a big action finishing) are shown fewer of, so they can't push out the key ones. */
export interface BigMoment extends MemoryEntry {
  readonly routine?: boolean;
  /** The video it's about (when it was filmed, which is what tells it from the others). */
  readonly video?: EpochMs;
}

/** Big moments and weekly reflections, oldest first. */
export interface LongTermMemory {
  readonly events: readonly BigMoment[];
  readonly reflections: readonly Reflection[];
}

export const EMPTY_LONG_TERM: LongTermMemory = { events: [], reflections: [] };

export function rememberBig(memory: LongTermMemory, entry: BigMoment): LongTermMemory {
  return { ...memory, events: [...memory.events, entry] };
}

export function rememberReflection(memory: LongTermMemory, reflection: Reflection): LongTermMemory {
  return { ...memory, reflections: [...memory.reflections, reflection] };
}

/**
 * Big events, in either agent's words: big actions, his videos and rent day.
 * Not sleep, which happens every night, nor the filming itself: the video that
 * comes of it is remembered instead.
 */
function isBigMoment(event: WorldEvent): boolean {
  switch (event.type) {
    case "actionFinished":
      return isBig(event.action) && event.action !== "sleep" && event.action !== "filmContent";
    case "videoFilmed":
    case "videoRefused":
    case "videoEdited":
    case "videoBinned":
    case "uploadFailed":
    case "videoSent":
    case "videoUp":
    case "contentPosted":
    case "videoResult":
    case "videosAllDied":
    case "interestKept":
    case "hobbyStarted":
    case "hobbyLevel":
    case "itemArrived":
    case "rentPaid":
    case "evicted":
      return true;
    default:
      return false;
  }
}

/** What became of a video, worded to cover the filming too, since it takes its place in memory. Other events are left as they are. */
function coveringFilming(event: WorldEvent, text: string | null): string | null {
  if (text === null) return null;
  if (event.type === "contentPosted" || event.type === "videoSent" || event.type === "videoUp") return text.replace("posted", "filmed and posted");
  if (event.type === "videoResult") return text.replace("your video", "filmed and posted").replace("Mando's video", "Mando filmed and posted");
  if (event.type === "uploadFailed") return text.replace("tried", "filmed and tried");
  if (event.type === "videoEdited") return `filmed and edited a video: "${event.video.title}"`;
  return text;
}

/** The event as a big moment for Mando, or null if it isn't one. Working out that Kimi hid something is one. */
export function bigMomentForMando(event: WorldEvent, world: WorldState): string | null {
  const caught = event.type === "itemFound" && event.caughtKimi;
  return isBigMoment(event) || caught ? coveringFilming(event, eventForMando(event, world)) : null;
}

/** The event as a big moment for Kimi, or null if it isn't one. */
export function bigMomentForKimi(event: WorldEvent): string | null {
  return isBigMoment(event) ? coveringFilming(event, eventForKimi(event)) : null;
}

/** Kimi's words that count as a fight (by her action's name), as Mando remembers hearing them. */
const FIGHTS_FOR_MANDO: Readonly<Record<string, (words: string) => string>> = {
  guiltTrip: (words) => `Kimi guilt-tripped you: "${words}"`,
  bringUpPastFailures: (words) => `Kimi brought up your past failures: "${words}"`,
};

/** The same fights, as Kimi remembers saying them. */
const FIGHTS_FOR_KIMI: Readonly<Record<string, (words: string) => string>> = {
  guiltTrip: (words) => `you guilt-tripped Mando: "${words}"`,
  bringUpPastFailures: (words) => `you brought up Mando's past failures: "${words}"`,
};

/** A guilt trip or past failures he heard, as a big moment for him; null for anything else. */
export function fightMomentForMando(action: string, spoken: string): string | null {
  return FIGHTS_FOR_MANDO[action]?.(spoken) ?? null;
}

/** A guilt trip or past failures he heard, as a big moment for her; null for anything else. */
export function fightMomentForKimi(action: string, spoken: string): string | null {
  return FIGHTS_FOR_KIMI[action]?.(spoken) ?? null;
}

/** Stored events that are routine, besides how most of his videos do. */
const ROUTINE: readonly WorldEvent["type"][] = ["actionFinished", "videoFilmed", "videoRefused", "videoEdited", "videoBinned", "uploadFailed", "videoSent", "videoUp"];

/** The results worth remembering for long. */
const KEY_RESULTS: readonly ContentOutcome[] = ["big", "viral"];

/** Whether a stored event is routine: a big action finishing, or a video that did nothing special. */
const isRoutine = (event: WorldEvent): boolean =>
  ROUTINE.includes(event.type) || ((event.type === "contentPosted" || event.type === "videoResult") && !KEY_RESULTS.includes(event.outcome));

/**
 * Adds an event to a long-term memory, if it's big enough to keep. `inWords`
 * says it as this agent remembers it, or gives null if it isn't.
 *
 * What became of a video (edited, posted, refused or binned) takes the place of its filming.
 * So "filmed a video" always means one that's still waiting to be posted, and
 * nobody remembers a video as filmed without remembering that it went up.
 */
function rememberEvent(memory: LongTermMemory, event: WorldEvent, inWords: (event: WorldEvent) => string | null): LongTermMemory {
  const text = inWords(event);
  if (text === null) return memory;
  const video = "video" in event ? event.video.filmedAt : undefined;
  const entry: BigMoment = { at: event.at, text, ...(isRoutine(event) ? { routine: true } : {}), ...(video === undefined ? {} : { video }) };
  const events = video === undefined ? memory.events : memory.events.filter((e) => e.video !== video);
  return rememberBig({ ...memory, events }, entry);
}

/** Mando's long-term memory after an event. `world` is the world after it. */
export const rememberEventForMando = (memory: LongTermMemory, event: WorldEvent, world: WorldState): LongTermMemory =>
  rememberEvent(memory, event, (e) => bigMomentForMando(e, world));

/** Kimi's long-term memory after an event. */
export const rememberEventForKimi = (memory: LongTermMemory, event: WorldEvent): LongTermMemory =>
  rememberEvent(memory, event, bigMomentForKimi);

/** Shown on one line, so a reflection written over several lines can't break the list. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * The value for {{long_term_memories}}: the latest reflections, then the latest
 * key moments and the latest few routine ones together, oldest first.
 */
export function longTermText(memory: LongTermMemory): string {
  const reflections = memory.reflections.slice(-DIALS.memory.reflectionsShown);
  const key = memory.events.filter((e) => e.routine !== true).slice(-DIALS.memory.longTermShown);
  const routine = memory.events.filter((e) => e.routine === true).slice(-DIALS.memory.routineShown);
  const events = memory.events.filter((e) => key.includes(e) || routine.includes(e));
  const parts: string[] = [];
  if (reflections.length > 0) parts.push("Looking back on each week:", ...reflections.map((r) => `- Week ${r.week}: "${oneLine(r.text)}"`));
  if (events.length > 0) parts.push("Big moments:", ...events.map((e) => `- ${toSydneyTime(e.at).label}: ${e.text}`));
  return parts.length === 0 ? "- nothing yet" : parts.join("\n");
}
