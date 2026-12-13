// How a video does in a practice game: one roll per post. A live game goes by
// the real views instead (results.ts).
// See docs/design/economy-and-luck.md, "Content payouts".

import { CONTENT_OUTCOMES, type ContentOutcome } from "@kimi-mando/shared";
import { DIALS, type Range } from "../config/dials";

/** A whole number from range.min to range.max (both included), using `random` (0 to just under 1). */
export function randomInt(random: () => number, range: Range): number {
  return range.min + Math.floor(random() * (range.max - range.min + 1));
}

/**
 * Rolls a post's result, then the followers it brings.
 * The first random number picks the result: the chances are laid end to end
 * (dead 0 to 0.75, eh 0.75 to 0.92, and so on) and the number lands in one of
 * them. With Kimi's content idea, the "WithKimiIdea" chances are used.
 */
export function rollPayout(random: () => number, withKimiIdea: boolean): { readonly outcome: ContentOutcome; readonly followers: number } {
  const roll = random();
  let upTo = 0;
  const outcome =
    CONTENT_OUTCOMES.find((candidate) => {
      const { chance, chanceWithKimiIdea } = DIALS.contentPayouts[candidate];
      upTo += withKimiIdea ? chanceWithKimiIdea : chance;
      return roll < upTo;
    }) ?? "viral"; // the chances can add up to a hair under 1
  return { outcome, followers: randomInt(random, DIALS.contentPayouts[outcome].followers) };
}
