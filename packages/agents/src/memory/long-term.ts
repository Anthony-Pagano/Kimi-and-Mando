// Long-term memory: the big moments and the weekly reflections, kept for good.
// See docs/design/memory.md. Short-term memory fades; this doesn't, so an
// eviction from weeks ago can still come up. Only a prompt's view of it is
// capped (DIALS.memory.longTermShown and reflectionsShown).
//
// Each agent's long-term memory is built only from what that agent experienced:
// Kimi is never told that Mando worked out she hid something.

import type { EpochMs, WorldEvent, WorldState } from "@kimi-mando/shared";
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

/** Big events, in either agent's words: big actions (not sleep: it happens every night), viral posts and rent day. */
function isBigMoment(event: WorldEvent): boolean {
  switch (event.type) {
    case "actionFinished":
      return isBig(event.action) && event.action !== "sleep";
    case "contentPosted":
      return event.outcome === "viral";
    case "rentPaid":
    case "evicted":
      return true;
    default:
      return false;
  }
}

/** The event as a big moment for Mando, or null if it isn't one. Working out that Kimi hid something is one. */
export function bigMomentForMando(event: WorldEvent, world: WorldState): string | null {
  const caught = event.type === "itemFound" && event.caughtKimi;
  return isBigMoment(event) || caught ? eventForMando(event, world) : null;
}

/** The event as a big moment for Kimi, or null if it isn't one. */
export function bigMomentForKimi(event: WorldEvent): string | null {
  return isBigMoment(event) ? eventForKimi(event) : null;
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

/** Whether a stored event is routine: a big action finishing. */
export const isRoutine = (event: WorldEvent): boolean => event.type === "actionFinished";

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
