// Is an action possible right now? The simulation decides, not the agent.
// An impossible request gets a plain-English reason and is never quietly fixed.

import type { ActionRequest, WorldState } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";
import { hiddenItems } from "../items/hidden-items";
import { effect, isForced, lengthRange } from "./catalogue";
import { noShiftsLeftToday, shiftsToday } from "./shifts";

/** How long a request will take: the chosen minutes, or the fixed length. */
export function actionMinutes(request: ActionRequest): number {
  return request.minutes ?? lengthRange(request.action).min;
}

/** `null` if Mando can do this now; otherwise the reason he can't. */
export function checkAction(world: WorldState, request: ActionRequest): string | null {
  const { action, minutes } = request;
  if (isForced(action)) return "Moving out isn't something he chooses: it happens after an eviction.";

  // Actions can't be interrupted.
  const current = world.mando.activity;
  if (current !== null) return `Mando is busy with ${current.action} and can't be interrupted.`;
  if (world.mando.movingOutPending) return "He has to move out first.";

  // Length: chosen within the range, in whole ticks; or the action's fixed length.
  const range = lengthRange(action);
  const fixedLength = range.min === range.max;
  const tick = DIALS.time.tickMinutes;
  if (minutes === undefined) {
    if (!fixedLength) return `Choose how long to ${action}: ${range.min} to ${range.max} minutes.`;
  } else {
    if (fixedLength && minutes !== range.min) return `${action} always takes ${range.min} minutes.`;
    if (minutes < range.min || minutes > range.max) {
      return `${action} must last ${range.min} to ${range.max} minutes.`;
    }
    if (minutes % tick !== 0) return `Lengths must be a multiple of ${tick} minutes.`;
  }

  // Costs he must be able to pay at the start.
  const cost = -effect(action, "coins");
  if (cost > 0 && world.coins < cost) return `Not enough coins: ${action} costs ${cost}, he has ${world.coins}.`;
  const mealsNeeded = -effect(action, "fridgeMeals");
  if (mealsNeeded > 0 && world.apartment.fridge.meals < mealsNeeded) return "The fridge is empty.";

  // Things he needs to have.
  if (action === "gamingMarathon" && world.items.controller !== "livingArea") {
    return "The controller isn't in the living area.";
  }
  if ((action === "scrollPhone" || action === "checkFollowerStats") && world.items.phone !== "withMando") {
    return "He doesn't have his phone.";
  }
  if (action === "workShift" && noShiftsLeftToday(world)) {
    return `The pizza shop has no more shifts today: he's already worked ${shiftsToday(world)}.`;
  }
  if (action === "eatInstantNoodles") {
    if (world.apartment.fridge.meals > 0) return "There's food in the fridge: noodles are for when there's nothing else.";
    const groceries = -effect("groceryRun", "coins");
    if (world.coins >= groceries) return `He can afford a grocery run (${groceries} coins): noodles are for when he's broke.`;
  }
  const { drafts, footage, posting } = world.content;
  if (action === "filmContent") {
    const { maxDrafts } = DIALS.video;
    if (footage !== null) return "He's still putting the last one together.";
    if (drafts.length >= maxDrafts) return `He already has ${maxDrafts} videos to post: he has to post one first.`;
  }
  if (action === "postContent") {
    if (posting !== null) return "His last video is still going up.";
    if (drafts.length === 0) return "There's no filmed video to post.";
    if (request.video === undefined && drafts.length > 1) return `Say which video to post: 1 to ${drafts.length}.`;
    if (request.video !== undefined && drafts[request.video - 1] === undefined) return `There's no video ${request.video}: he has ${drafts.length}.`;
  }
  if (action === "searchForItem" && hiddenItems(world).length === 0) return "Nothing's missing.";

  return null;
}
