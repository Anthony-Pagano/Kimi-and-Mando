// The words and the colour of the rent tag (ui/top-display.ts): how much of
// the rent he has, how much is missing and how long is left; or that they're
// evicted. Pure functions of the world, so they're easy to test.

import type { MandoState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

/** "4 days 16 h", "5 h 20 min", "45 min": the two biggest parts. Never rounded up, as the agents see it. */
export function timeLeft(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / MINUTE_MS);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const parts =
    days > 0
      ? [`${days} ${days === 1 ? "day" : "days"}`, hours % 24 > 0 ? `${hours % 24} h` : ""]
      : [hours > 0 ? `${hours} h` : "", minutes % 60 > 0 || hours === 0 ? `${minutes % 60} min` : ""];
  return parts.filter(Boolean).join(" ");
}

/**
 * How the rent is going: good once he has it all, a warning while he's short,
 * and bad if he still is on the last day. `msLeft` is null if nobody has said
 * when it's due.
 */
export function rentBand(coins: number, msLeft: number | null, visuals: Visuals): "good" | "warning" | "bad" {
  const { rent } = visuals.stats;
  if (coins >= rent.coins) return "good";
  return msLeft !== null && msLeft <= rent.lastHours * HOUR_MS ? "bad" : "warning";
}

/** "70 to go," and "due in 4 days 16 h", or "Covered," and "due in 5 h": apart, so a narrow tag can break the line between them. */
export function rentWords(coins: number, msLeft: number | null, visuals: Visuals): readonly string[] {
  const missing = visuals.stats.rent.coins - coins;
  const money = missing > 0 ? `${missing} to go` : "Covered";
  return msLeft === null ? [money] : [`${money},`, `due in ${timeLeft(msLeft)}`];
}

/** What the tag says in place of that from the moment they're evicted until he has moved out; null at any other time. */
export function evictedWords({ movingOutPending, activity }: MandoState): readonly string[] | null {
  if (movingOutPending) return ["Evicted,", "moving out next"];
  return activity?.action === "movingOut" ? ["Evicted,", "moving out now"] : null;
}
