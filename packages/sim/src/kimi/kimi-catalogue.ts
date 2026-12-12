// Facts about Kimi's actions: what they cost, how long they take, and which
// ones are talking or writing. See docs/design/needs-and-actions.md, "Kimi".

import type { KimiActionName } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";

/** Actions whose words Mando hears straight away. He must be able to hear. */
export const TALKING_ACTIONS: readonly KimiActionName[] = [
  "talkToMando",
  "encourageOrPraise",
  "guiltTrip",
  "bringUpPastFailures",
];

/** Actions whose words are written down (the note, plan or idea), not said aloud. */
export const WRITING_ACTIONS: readonly KimiActionName[] = ["leaveNote", "makePlan", "prepareContentIdea"];

export const isTalking = (action: KimiActionName) => TALKING_ACTIONS.includes(action);
export const isWriting = (action: KimiActionName) => WRITING_ACTIONS.includes(action);

/** Every Kimi dial has a cost; most have a length, and some have more numbers. */
interface KimiDial {
  readonly cost: number;
  readonly minutes?: number;
  readonly fun?: boolean;
}

const dial = (action: KimiActionName): KimiDial => DIALS.kimiActions[action];

/** Points the action costs her. */
export function kimiCost(action: KimiActionName): number {
  return dial(action).cost;
}

/** How long the action takes her, in minutes. Waiting takes no time: she just waits for the next moment to think. */
export function kimiMinutes(action: KimiActionName): number {
  return dial(action).minutes ?? 0;
}

/** Whether it's only for her own fun: for while Mando is out, and over as soon as he's home. */
export function isFun(action: KimiActionName): boolean {
  return dial(action).fun === true;
}

/** Kimi's weekly points budget: base + perFortune × fortune, rounded down (economy-and-luck.md). */
export function weeklyPoints(fortune: number): number {
  const { base, perFortune } = DIALS.kimiPoints.weeklyBudget;
  return Math.floor(base + perFortune * fortune);
}
