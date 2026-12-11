// How a posted video does: one roll per post.
// See docs/design/economy-and-luck.md, "Content payouts".

import type { ContentOutcome } from "@kimi-mando/shared";
import { DIALS, type Range } from "../config/dials";

/** A whole number from range.min to range.max (both included), using `random` (0 to just under 1). */
export function randomInt(random: () => number, range: Range): number {
  return range.min + Math.floor(random() * (range.max - range.min + 1));
}

export interface Payout {
  readonly outcome: ContentOutcome;
  readonly coins: number;
  readonly followers: number;
}

const OUTCOMES: readonly ContentOutcome[] = ["flop", "decent", "viral"];

/**
 * Rolls a post's outcome, then its coins and followers.
 * The first random number picks the outcome: the chances are laid end to end
 * (flop 0 to 0.70, decent 0.70 to 0.95, viral 0.95 to 1) and the number lands
 * in one of them. With Kimi's content idea, the "WithKimiIdea" chances are used.
 */
export function rollPayout(random: () => number, withKimiIdea: boolean): Payout {
  const roll = random();
  let outcome: ContentOutcome = "viral";
  let upTo = 0;
  for (const candidate of OUTCOMES) {
    const odds = DIALS.contentPayouts[candidate];
    upTo += withKimiIdea ? odds.chanceWithKimiIdea : odds.chance;
    if (roll < upTo) {
      outcome = candidate;
      break;
    }
  }
  const table = DIALS.contentPayouts[outcome];
  return { outcome, coins: randomInt(random, table.coins), followers: randomInt(random, table.followers) };
}
