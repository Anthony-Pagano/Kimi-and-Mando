// Is an action possible right now? The simulation decides, not the agent.
// An impossible request gets a plain-English reason and is never quietly fixed.

import type { ActionRequest, WorldState } from "@kimi-mando/shared";
import { toSydneyTime } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { hiddenItems } from "../items/hidden-items";
import { videosKept, whyNotPosting } from "../content/going-up";
import { hobbyMeant, isHobbyAction, whyNotHobby, type HobbyAction } from "../interests/hobbies";
import { itemFor, waitingFor, whyNotAsk } from "../interests/hobby-items";
import { findTopic, whyNotResearch } from "../interests/interests";
import { sameTopic } from "../interests/topics";
import { actionPrice, effect, isDaytimeOnly, isForced, lengthRange, VIDEO_ACTIONS } from "./catalogue";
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
  const cost = actionPrice(action);
  if (cost > 0 && world.coins < cost) return `Not enough coins: ${action} costs ${cost}, he has ${world.coins}.`;
  const mealsNeeded = -effect(action, "fridgeMeals");
  if (mealsNeeded > 0 && world.apartment.fridge.meals < mealsNeeded) return "The fridge is empty.";

  // Going out for fun is for the daytime.
  const { from, before } = DIALS.outings.setOff;
  const { hour } = toSydneyTime(world.time);
  if (isDaytimeOnly(action) && (hour < from || hour >= before)) {
    return `That's a daytime thing: he can set off between ${from}:00 and ${before}:00.`;
  }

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
    const groceries = actionPrice("groceryRun");
    if (world.coins >= groceries) return `He can afford a grocery run (${groceries} coins): noodles are for when he's broke.`;
  }
  if (action === "filmContent") {
    const { maxDrafts } = DIALS.video;
    if (world.content.footage !== null) return "He's still putting the last one together.";
    if (videosKept(world) >= maxDrafts) return `He already has ${maxDrafts} videos waiting: he has to post or bin one first.`;
  }
  if (action === "searchForItem" && hiddenItems(world).length === 0) return "Nothing's missing.";

  if (action === "research") return checkResearch(world, request);
  if (action === "requestItem") return whyNotAsk(world, request);
  if (isHobbyAction(action)) return whyNotHobby(world, action, request) ?? whyNothingToDoItWith(world, action, request);

  return VIDEO_ACTIONS.includes(action) ? checkVideoAction(world, request) : null;
}

/** Once things can be made for him, doing a hobby takes the thing that goes with it. While he waits for it he makes do: that can take a day, as the author has to see it first. */
function whyNothingToDoItWith(world: WorldState, action: HobbyAction, { topic }: ActionRequest): string | null {
  const meant = hobbyMeant(world, action, topic);
  if (!world.workshop?.open || meant === undefined || itemFor(world, meant.name) !== null) return null;
  // Nothing is made for a hobby before its first item's level, so until then he makes do.
  if (meant.hobby.level < DIALS.interests.hobbies.items.fromLevel) return null;
  const { name } = meant;
  if (sameTopic(waitingFor(world)?.hobby ?? "", name)) return null;
  return `He has nothing to do it with yet: ${name} needs something in the flat first.`;
}

/** Looking something up: can he at all, and is it a topic? One he tried and didn't keep needs `again`, so he's reminded of it first. */
function checkResearch(world: WorldState, { topic, about, again }: ActionRequest): string | null {
  const cant = whyNotResearch(world);
  if (cant !== null) return cant;
  const { topicMaxChars } = DIALS.interests;
  if (topic === undefined || topic.trim() === "") return 'Say what to look up, as the "topic".';
  if (topic.length > topicMaxChars || (about ?? "").length > topicMaxChars) return `A topic is a few words: at most ${topicMaxChars} characters.`;
  const known = findTopic(world, topic);
  const last = known?.ratings.at(-1);
  if (known === undefined || last === undefined || again === true || known.status === "interest" || known.status === "faded") return null;
  const when = toSydneyTime(last.at).label.split(" ").slice(0, 3).join(" ");
  return `He looked up ${known.name} on ${when} and gave it ${last.score} out of 10: "${last.reason}" To do it anyway, he has to add "again": true.`;
}

/** Posting and editing: does he have the video he means, and can he do that to it now? */
function checkVideoAction(world: WorldState, { action, video }: ActionRequest): string | null {
  const { drafts, posting, editing } = world.content;
  const verb = action === "postContent" ? "post" : "edit";
  const notPosting = verb === "post" ? whyNotPosting(world) : null;
  if (notPosting !== null) return notPosting;
  if (verb === "post" && posting !== null) return "His last video is still going up.";
  if (verb === "edit" && editing !== null) return "He's still editing the last one.";
  if (drafts.length === 0) return verb === "post" ? "There's no filmed video to post." : "There's no video to edit.";
  if (video === undefined && drafts.length > 1) return `Say which video to ${verb}: 1 to ${drafts.length}.`;
  const chosen = drafts[(video ?? 1) - 1];
  if (chosen === undefined) return `There's no video ${video}: he has ${drafts.length}.`;
  if (verb === "edit") return null;
  if (chosen.filmedAt === editing?.filmedAt) return "He's still editing that one.";
  if (chosen.refused !== undefined) return `Instagram wouldn't take that one, because ${chosen.refused}: he has to change it first.`;
  return null;
}
