// Finishing Mando's current action: its results arrive now.
// Costs were already paid when it started (start-action.ts).
// See docs/design/needs-and-actions.md, "How effects combine".

import type { Needs, WorldEvent, WorldState } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";
import { clamp } from "../util/clamp";
import { rollPayout } from "../content/roll-payout";
import { findItems } from "../items/hidden-items";
import { effect } from "./catalogue";

/** A new world, plus what happened on the way. */
export interface StepResult {
  readonly world: WorldState;
  readonly events: readonly WorldEvent[];
}

/**
 * Applies the end-of-action results and makes Mando idle again.
 * `random` is for posting's result and `findRandom` for a search; they're passed
 * in so tests can fix the outcome, and kept apart so seeded runs stay repeatable.
 */
export function finishAction(world: WorldState, random: () => number, findRandom: () => number = random): StepResult {
  const activity = world.mando.activity;
  if (activity === null) throw new Error("finishAction called while Mando is idle");
  const { action } = activity;
  const boosts = activity.boosts ?? {};
  const kimiHelp = DIALS.kimiActions;
  const { needs: needRules, apartment: apartmentRules } = DIALS;

  /** A need plus the action's one-off effect on it, kept within 0 to 100. */
  const plus = (value: number, key: keyof Needs, change = effect(action, key)) =>
    clamp(value + change, needRules.min, needRules.max);
  const old = world.mando.needs;
  const needs: Needs = {
    // A meal Kimi prepped fills him up more; filming with her camera set-up tires him less.
    hunger: boosts.preppedMeal ? plus(old.hunger, "hunger", kimiHelp.prepMeal.mealHunger) : plus(old.hunger, "hunger"),
    cleanliness: action === "shower" ? needRules.cleanliness.showerResetsTo : plus(old.cleanliness, "cleanliness"),
    energy: boosts.camera ? plus(old.energy, "energy", kimiHelp.setUpCamera.filmingEnergy) : plus(old.energy, "energy"),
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
      // Back from a shift, a grocery run or an outing, he arrives home in the living area.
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
      ideaVideos: content.ideaVideos + (boosts.idea ? 1 : 0),
      followersAtLastCheck: action === "checkFollowerStats" ? content.followers : content.followersAtLastCheck,
    },
  };

  const finished: WorldEvent = { type: "actionFinished", at: world.time, action };
  if (action === "checkFollowerStats") {
    const gained = content.followers - content.followersAtLastCheck;
    return {
      world: next,
      events: [finished, { type: "statsChecked", at: world.time, followers: content.followers, gained }],
    };
  }
  if (action === "searchForItem") {
    const search = findItems(next, findRandom, true);
    return { world: search.world, events: [finished, ...search.events] };
  }
  if (action !== "postContent") return { world: next, events: [finished] };
  return postContent(next, random, finished);
}

/**
 * Posting: roll the payout, add coins and followers, and let the result move
 * Mando's belief that it'll all work out (economy-and-luck.md, "Belief").
 * A video filmed from Kimi's idea is posted first and rolls with her idea's odds.
 */
function postContent(world: WorldState, random: () => number, finished: WorldEvent): StepResult {
  const withKimiIdea = world.content.ideaVideos > 0;
  const payout = rollPayout(random, withKimiIdea);
  const { change, min, max } = DIALS.belief;
  const beliefChange =
    payout.outcome === "viral" ? change.viralPost : payout.outcome === "decent" ? change.decentPost : 0;
  const posted: WorldState = {
    ...world,
    coins: world.coins + payout.coins,
    mando: { ...world.mando, belief: clamp(world.mando.belief + beliefChange, min, max) },
    content: {
      ...world.content,
      unpostedVideos: world.content.unpostedVideos - 1,
      ideaVideos: world.content.ideaVideos - (withKimiIdea ? 1 : 0),
      followers: world.content.followers + payout.followers,
    },
  };
  return { world: posted, events: [finished, { type: "contentPosted", at: world.time, ...payout }] };
}
