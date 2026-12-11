// Mando's view of the world: the changing part of his prompt.
// See docs/design/brain-loop.md, "What goes into each prompt" and "Privacy rules".
// Mando never sees luck, fortune or Kimi's points, and never learns an item was
// hidden: he only notices he can't find it.

import { MANDO_ACTIONS, type ItemLocation, type MandoActionName, type MandoLocation, type WorldState } from "@kimi-mando/shared";
import { checkAction, DIALS, lengthRange, nextRentDue, toSydneyTime } from "@kimi-mando/sim";
import type { NeedsDisplay } from "../config/settings";
import type { MemoryEntry, ShortTermMemory } from "../memory/short-term";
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

const PLACE_NAMES: Readonly<Record<MandoLocation, string>> = {
  livingArea: "the living area",
  bedroom: "the bedroom",
  bathroom: "the bathroom",
  kitchen: "the kitchen",
  away: "out",
};

/** Where an item is, as Mando knows it. "hidden" reads as "can't find it". */
function itemPlace(location: ItemLocation): string {
  if (location === "hidden") return "you can't find it";
  if (location === "withMando") return "with you";
  return `in ${PLACE_NAMES[location]}`;
}

function memoryLines(entries: readonly MemoryEntry[]): string[] {
  if (entries.length === 0) return ["- nothing yet"];
  return entries.map((e) => `- ${toSydneyTime(e.at).label}: ${e.text}`);
}

function optionLine(option: Option): string {
  const { min, max } = option.minutes;
  if (min === max) return `- ${option.action} (${min} min)`;
  return `- ${option.action} (choose ${min} to ${max} min, in steps of ${DIALS.time.tickMinutes})`;
}

/** The prompt text describing Mando's situation right now. */
export function describeMandoView(
  world: WorldState,
  memory: ShortTermMemory,
  lastRejection: string | null,
  display: NeedsDisplay,
): string {
  const { mando, apartment, items, content } = world;
  const msUntilRent = nextRentDue(world.time) - world.time;
  const hoursUntilRent = Math.round(msUntilRent / (60 * 60 * 1000));

  const sections: string[][] = [
    [
      "## Now",
      `It's ${toSydneyTime(world.time).label}. You're in ${PLACE_NAMES[mando.location]}.`,
      `You have ${world.coins} coins. Rent is ${DIALS.economy.rentPerWeek} coins, due in ${hoursUntilRent} hours.`,
      ...(isGroggy(world) ? ["You're groggy: you only just woke up."] : []),
    ],
    [
      "## How you feel",
      ...describeNeeds(mando.needs, display),
      `Money: ${describeConfidence(mando.belief, world.fortune)}`,
    ],
    [
      "## Around you",
      `The apartment is ${describeMess(apartment.mess)}.`,
      `The fridge has ${apartment.fridge.meals} meals.`,
      `Game controller: ${itemPlace(items.controller)}. Phone: ${itemPlace(items.phone)}.`,
      `You have ${content.followers} followers and ${content.unpostedVideos} filmed videos not posted yet.`,
    ],
    ["## What you did recently", ...memoryLines(memory.actions)],
    ["## What you thought recently", ...memoryLines(memory.thoughts)],
    ...(lastRejection === null ? [] : [["## Your last choice didn't work", lastRejection]]),
    ["## What you can do now", ...availableOptions(world).map(optionLine)],
  ];
  return sections.map((lines) => lines.join("\n")).join("\n\n");
}
