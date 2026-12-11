// Facts about Kimi's actions: what they cost, how long they take, and which
// ones are talking or writing. See docs/design/needs-and-actions.md, "Kimi".

import { DIALS } from "../config/dials";

/** Kimi's weekly points budget: base + perFortune × fortune, rounded down (economy-and-luck.md). */
export function weeklyPoints(fortune: number): number {
  const { base, perFortune } = DIALS.kimiPoints.weeklyBudget;
  return Math.floor(base + perFortune * fortune);
}
