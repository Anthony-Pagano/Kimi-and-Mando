// Finishing Mando's current action: its results arrive now.
// Costs were already paid when it started (start-action.ts).
// See docs/design/needs-and-actions.md, "How effects combine".

import type { ContentStats, Needs, WorldEvent, WorldState } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";
import { clamp } from "../util/clamp";
import { practised } from "../interests/hobbies";
import { waitingFor } from "../interests/hobby-items";
import { findItems } from "../items/hidden-items";
import { effect } from "./catalogue";

/** A new world, plus what happened on the way. */
export interface StepResult {
  readonly world: WorldState;
  readonly events: readonly WorldEvent[];
}

/** The latest numbers of his videos that have any. */
const latestNumbers = ({ posted }: ContentStats) =>
  posted.flatMap(({ filmedAt, list: { title }, views, likes }) => (views === null ? [] : [{ video: { filmedAt, title }, views, likes }]));

/**
 * Applies the end-of-action results and makes Mando idle again.
 * `findRandom` is for a search; it's passed in so tests can fix the outcome.
 * Footage and a finished post aren't settled here: see content/videos.ts.
 */
export function finishAction(world: WorldState, findRandom: () => number): StepResult {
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
      footage: action === "filmContent" ? { filmedAt: world.time, mess: world.apartment.mess, kimisIdea: boosts.idea ?? null } : content.footage,
      followersAtLastCheck: action === "checkFollowerStats" ? content.followers : content.followersAtLastCheck,
    },
  };

  const finished: WorldEvent = { type: "actionFinished", at: world.time, action, ...(activity.hobby === undefined ? {} : { hobby: activity.hobby }) };
  if (activity.hobby !== undefined) {
    const done = practised(next, activity.hobby);
    return { world: done.world, events: [finished, ...done.events] };
  }
  if (action === "checkFollowerStats") {
    const gained = content.followers - content.followersAtLastCheck;
    return {
      world: next,
      events: [finished, { type: "statsChecked", at: world.time, followers: content.followers, gained, ...(content.live === null ? {} : { videos: latestNumbers(content) }) }],
    };
  }
  if (action === "requestItem") {
    // The one he's waiting for is the one he has just asked for: there's never more than one, and nobody starts on it before he's done.
    const item = waitingFor(next);
    return { world: next, events: item === null ? [finished] : [finished, { type: "itemAsked", at: world.time, hobby: item.hobby, level: item.level, words: item.words, price: item.price }] };
  }
  if (action === "searchForItem") {
    const search = findItems(next, findRandom, true);
    return { world: search.world, events: [finished, ...search.events] };
  }
  return { world: next, events: [finished] };
}
