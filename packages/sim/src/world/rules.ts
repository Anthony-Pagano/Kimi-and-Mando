// The rules a run must never break, checked against any world state. The
// simulation is built so these can't happen; this is the alarm if one does
// (roadmap step 5: "nothing breaks the rules"). Each break is a plain sentence.

import type { WorldState } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";
import { weeklyPoints } from "../kimi/kimi-catalogue";

/** Actions that take Mando out of the apartment. */
const AWAY_ACTIONS: readonly string[] = ["workShift", "groceryRun"];
const PHONE_ACTIONS: readonly string[] = ["scrollPhone", "checkFollowerStats"];

/** Every rule the world breaks right now; empty if none. */
export function ruleBreaks(world: WorldState): string[] {
  const breaks: string[] = [];
  const { mando, kimi, apartment, content, items } = world;
  const { min, max } = DIALS.needs;
  const activity = mando.activity?.action;

  for (const [need, value] of Object.entries(mando.needs)) {
    if (value < min || value > max) breaks.push(`Mando's ${need} is ${value}, outside ${min} to ${max}.`);
  }
  const mess = DIALS.apartment.mess;
  if (apartment.mess < mess.min || apartment.mess > mess.max) {
    breaks.push(`The mess is ${apartment.mess}, outside ${mess.min} to ${mess.max}.`);
  }
  if (world.coins < 0) breaks.push(`Mando has ${world.coins} coins.`);

  const budget = weeklyPoints(world.fortune);
  if (kimi.points < 0) breaks.push(`Kimi has ${kimi.points} points.`);
  if (kimi.points > budget) breaks.push(`Kimi has ${kimi.points} points, more than her weekly budget of ${budget}.`);

  const { meals, preppedMeals } = apartment.fridge;
  if (preppedMeals > meals) breaks.push(`The fridge has ${preppedMeals} prepped meals but only ${meals} meals.`);
  if (meals > DIALS.apartment.fridge.capacityMeals) breaks.push(`The fridge has ${meals} meals, more than it holds.`);
  if (content.ideaVideos > content.unpostedVideos) {
    breaks.push(`${content.ideaVideos} videos from Kimi's idea, but only ${content.unpostedVideos} unposted.`);
  }

  if (activity === "gamingMarathon" && items.controller === "hidden") breaks.push("Mando is gaming but the controller is hidden.");
  if (activity !== undefined && PHONE_ACTIONS.includes(activity) && items.phone !== "withMando") {
    breaks.push(`Mando is using his phone (${activity}) but doesn't have it.`);
  }
  if (mando.location === "away" && (activity === undefined || !AWAY_ACTIONS.includes(activity))) {
    breaks.push("Mando is away but not on a shift or a grocery run.");
  }
  return breaks;
}
