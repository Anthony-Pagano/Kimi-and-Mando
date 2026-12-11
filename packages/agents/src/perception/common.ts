// Wording both agents' views share: times, rooms, memory lines.

import type { MandoLocation, WorldState } from "@kimi-mando/shared";
import { DIALS, isAsleep, nextRentDue, toSydneyTime } from "@kimi-mando/sim";
import type { MemoryEntry, ShortTermMemory } from "../memory/short-term";

/** Room names as they read after "the", as in "You're in the bedroom". */
export const ROOM_NAMES: Readonly<Record<MandoLocation, string>> = {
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
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "08:00", Sydney time. */
export function clockTime(time: number): string {
  const t = toSydneyTime(time);
  return `${pad(t.hour)}:${pad(t.minute)}`;
}

/** "Wed 16 Dec", Sydney time. */
export const dayLabel = (time: number) => toSydneyTime(time).label.split(" ").slice(0, 3).join(" ");

/** Two amounts like "4 days and 16 hours" or "1 hour", skipping a zero. */
const twoParts = (big: number, bigWord: string, small: number, smallWord: string) => {
  if (big === 0) return plural(small, smallWord);
  if (small === 0) return plural(big, bigWord);
  return `${plural(big, bigWord)} and ${plural(small, smallWord)}`;
};

/**
 * Like "4 days and 16 hours", or in the last day "1 hour and 40 minutes".
 * Always rounded down, so there's never less time left than it says.
 */
function untilText(ms: number): string {
  const minutes = Math.floor(ms / MS_PER_MINUTE);
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  if (hours < HOURS_PER_DAY) return twoParts(hours, "hour", minutes % MINUTES_PER_HOUR, "minute");
  return twoParts(Math.floor(hours / HOURS_PER_DAY), "day", hours % HOURS_PER_DAY, "hour");
}

/** The values for {{day}}, {{time}}, {{rent}} and {{time_until_rent}}. */
export function whenValues(world: WorldState) {
  return {
    day: dayLabel(world.time),
    time: clockTime(world.time),
    rent: String(DIALS.economy.rentPerWeek),
    time_until_rent: untilText(nextRentDue(world.time) - world.time),
  };
}

/** What Mando is doing, like "busy with workShift until 19:40". */
export function mandoActivityText(world: WorldState): string {
  const { activity } = world.mando;
  if (activity === null) return "not doing anything right now";
  if (isAsleep(world)) return `asleep until ${clockTime(activity.endsAt)}`;
  return `busy with ${activity.action} until ${clockTime(activity.endsAt)}`;
}

/** Recent actions and thoughts together, oldest first. */
export function memoryText(memory: ShortTermMemory): string {
  const entries: MemoryEntry[] = [...memory.actions, ...memory.thoughts].sort((a, b) => a.at - b.at);
  if (entries.length === 0) return "- nothing yet";
  return entries.map((e) => `- ${toSydneyTime(e.at).label}: ${e.text}`).join("\n");
}

/** Long-term memory arrives in a later step. */
export const NO_LONG_TERM_MEMORY = "- nothing yet";
