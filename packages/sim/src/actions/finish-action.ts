// Finishing Mando's current action: its results arrive now.
// Costs were already paid when it started (start-action.ts).
// See docs/design/needs-and-actions.md, "How effects combine".

import type { Needs, WorldEvent, WorldState } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";
import { clamp } from "../util/clamp";
import { effect } from "./catalogue";

/** A new world, plus what happened on the way. */
export interface StepResult {
  readonly world: WorldState;
  readonly events: readonly WorldEvent[];
}

/**
 * Applies the end-of-action results and makes Mando idle again.
 * `random` is for actions with a random result (posting); it's passed in so
 * tests can fix the outcome.
 */
export function finishAction(world: WorldState, random: () => number): StepResult {
  const activity = world.mando.activity;
  if (activity === null) throw new Error("finishAction called while Mando is idle");
  const { action } = activity;
  const { needs: needRules, apartment: apartmentRules } = DIALS;

  if (action === "postContent") {
    void random; // posting arrives in Task 6
    throw new Error("Posting content isn't built yet");
  }

  /** A need plus the action's one-off effect on it, kept within 0 to 100. */
  const plus = (value: number, key: keyof Needs) =>
    clamp(value + effect(action, key), needRules.min, needRules.max);
  const old = world.mando.needs;
  const needs: Needs = {
    hunger: plus(old.hunger, "hunger"),
    cleanliness: action === "shower" ? needRules.cleanliness.showerResetsTo : plus(old.cleanliness, "cleanliness"),
    energy: plus(old.energy, "energy"),
    boredom: action === "sleep" ? needRules.boredom.onWakingResetsTo : plus(old.boredom, "boredom"),
  };

  // Only gains here: costs were paid at the start.
  const coinsEarned = Math.max(0, effect(action, "coins"));
  const mealsBought = Math.max(0, effect(action, "fridgeMeals"));
  const fridge = world.apartment.fridge;
  const content = world.content;

  const next: WorldState = {
    ...world,
    coins: world.coins + coinsEarned,
    mando: {
      ...world.mando,
      activity: null,
      // Back from a shift or grocery run, he arrives home in the living area.
      location: world.mando.location === "away" ? "livingArea" : world.mando.location,
      wokeAt: action === "sleep" ? world.time : world.mando.wokeAt,
      needs,
    },
    apartment: {
      mess: clamp(world.apartment.mess + effect(action, "mess"), apartmentRules.mess.min, apartmentRules.mess.max),
      fridge: { ...fridge, meals: Math.min(apartmentRules.fridge.capacityMeals, fridge.meals + mealsBought) },
    },
    content: {
      ...content,
      unpostedVideos: content.unpostedVideos + (action === "filmContent" ? 1 : 0),
      followersAtLastCheck: action === "checkFollowerStats" ? content.followers : content.followersAtLastCheck,
    },
  };

  return { world: next, events: [{ type: "actionFinished", at: world.time, action }] };
}
