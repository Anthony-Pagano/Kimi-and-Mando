// Mando's view of the world: the values that fill the {{placeholders}} in
// prompts/mando.md. See docs/design/brain-loop.md, "What goes into each prompt"
// and "Privacy rules". Mando never sees luck, fortune or Kimi's points, and
// never learns an item was hidden: he only notices he can't find it.

import { MANDO_ACTIONS, type ItemLocation, type MandoActionName, type MandoLocation, type WorldState } from "@kimi-mando/shared";
import { checkAction, DIALS, lengthRange, nextRentDue, toSydneyTime } from "@kimi-mando/sim";
import type { NeedsDisplay } from "../config/settings";
import type { MemoryEntry, ShortTermMemory } from "../memory/short-term";
import type { MandoPlaceholder } from "../prompt/prompt-file";
import { describeConfidence, describeMess, describeNeeds, isGroggy } from "./feelings";

/** An action Mando can do now, with how long it can last. */
export interface Option {
  readonly action: MandoActionName;
  readonly minutes: { readonly min: number; readonly max: number };
}

/** The actions the simulation would allow right now. Range actions are checked at their shortest length. */
export function availableOptions(world: WorldState): readonly Option[] {
  return MANDO_ACTIONS.flatMap((action) => {
    const minutes = lengthRange(action);
    const request = minutes.min === minutes.max ? { action } : { action, minutes: minutes.min };
    return checkAction(world, request) === null ? [{ action, minutes }] : [];
  });
}

/** Room names as they read after "the", as in "You're in the bedroom". */
const ROOM_NAMES: Readonly<Record<MandoLocation, string>> = {
  livingArea: "living area",
  bedroom: "bedroom",
  bathroom: "bathroom",
  kitchen: "kitchen",
  away: "outside world",
};

const MS_PER_MINUTE = 60 * 1000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

const pad = (n: number) => String(n).padStart(2, "0");
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Where an item is, as Mando knows it. "hidden" reads as "can't find it". */
function itemPlace(location: ItemLocation): string {
  if (location === "hidden") return "you can't find it";
  if (location === "withMando") return "with you";
  return `in the ${ROOM_NAMES[location]}`;
}

/** Like "4 days and 16 hours", rounded to the hour. */
function untilText(ms: number): string {
  const hours = Math.round(ms / (MINUTES_PER_HOUR * MS_PER_MINUTE));
  const days = Math.floor(hours / HOURS_PER_DAY);
  const rest = hours % HOURS_PER_DAY;
  if (days === 0) return plural(rest, "hour");
  if (rest === 0) return plural(days, "day");
  return `${plural(days, "day")} and ${plural(rest, "hour")}`;
}

function activityText(world: WorldState): string {
  const { activity } = world.mando;
  if (activity === null) return "not doing anything right now";
  const ends = toSydneyTime(activity.endsAt);
  return `busy with ${activity.action} until ${pad(ends.hour)}:${pad(ends.minute)}`;
}

function feelingsText(world: WorldState, display: NeedsDisplay): string {
  return [
    ...describeNeeds(world.mando.needs, display),
    `Money: ${describeConfidence(world.mando.belief, world.fortune)}`,
    ...(isGroggy(world) ? ["groggy, you only just woke up"] : []),
  ].join("; ");
}

function perceptionText(world: WorldState, lastRejection: string | null): string {
  const { apartment, items, content } = world;
  return [
    `The apartment is ${describeMess(apartment.mess)}. The fridge has ${apartment.fridge.meals} meals.`,
    `Game controller: ${itemPlace(items.controller)}. Phone: ${itemPlace(items.phone)}.`,
    `You have ${content.followers} followers and ${content.unpostedVideos} filmed videos not posted yet.`,
    ...(lastRejection === null ? [] : [`Your last choice didn't work: ${lastRejection}`]),
  ].join("\n");
}

/** Recent actions and thoughts together, oldest first. */
function memoryText(memory: ShortTermMemory): string {
  const entries: MemoryEntry[] = [...memory.actions, ...memory.thoughts].sort((a, b) => a.at - b.at);
  if (entries.length === 0) return "- nothing yet";
  return entries.map((e) => `- ${toSydneyTime(e.at).label}: ${e.text}`).join("\n");
}

function optionLine({ action, minutes: { min, max } }: Option): string {
  if (min === max) return `- ${action} (${min} minutes)`;
  return `- ${action} (choose ${min} to ${max} minutes, in steps of ${DIALS.time.tickMinutes})`;
}

/** What goes into each {{placeholder}} of Mando's prompt right now. */
export function mandoPromptValues(
  world: WorldState,
  memory: ShortTermMemory,
  lastRejection: string | null,
  display: NeedsDisplay,
): Readonly<Record<MandoPlaceholder, string>> {
  const now = toSydneyTime(world.time);
  return {
    day: now.label.split(" ").slice(0, 3).join(" "),
    time: `${pad(now.hour)}:${pad(now.minute)}`,
    rent: String(DIALS.economy.rentPerWeek),
    time_until_rent: untilText(nextRentDue(world.time) - world.time),
    money: String(world.coins),
    needs_as_feelings: feelingsText(world, display),
    location: ROOM_NAMES[world.mando.location],
    current_activity: activityText(world),
    perception: perceptionText(world, lastRejection),
    recent_memories: memoryText(memory),
    long_term_memories: "- nothing yet",
    available_actions: availableOptions(world).map(optionLine).join("\n"),
  };
}
