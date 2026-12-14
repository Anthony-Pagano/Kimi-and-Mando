// Starting one of Mando's actions: check it's possible, pay its costs, move him
// to where it happens, and record it as his activity. Its results arrive when
// the tick finishes it (finish-action.ts): you pay at the counter, you eat after.
// Kimi's help that the action uses (the camera, her idea, a prepped meal) is
// taken now and noted on the activity as boosts; laid-out work clothes are used
// up when a shift starts.

import type { ActionRequest, Boosts, ContentStats, Draft, KimiHelp, MandoLocation, WorldEvent, WorldState } from "@kimi-mando/shared";
import { ACTION_PLACES, effect, VIDEO_ACTIONS } from "./catalogue";
import { sydneyDate } from "../clock/sydney-time";
import { hobbyMeant, isHobbyAction } from "../interests/hobbies";
import { askFor } from "../interests/hobby-items";
import { startReading } from "../interests/interests";
import { actionMinutes, checkAction } from "./check-action";
import { shiftsToday } from "./shifts";

const MS_PER_MINUTE = 60 * 1000;

export type StartResult =
  | { readonly ok: true; readonly world: WorldState; readonly event: WorldEvent }
  | { readonly ok: false; readonly reason: string };

export function startAction(world: WorldState, request: ActionRequest): StartResult {
  const reason = checkAction(world, request);
  if (reason !== null) return { ok: false, reason };

  const { action } = request;
  const minutes = actionMinutes(request);

  // Costs are paid now. Only negative effects count here; gains come at the end.
  const coinsSpent = Math.min(0, effect(action, "coins"));
  const mealsUsed = Math.min(0, effect(action, "fridgeMeals"));
  const fridge = world.apartment.fridge;
  const { help } = world;

  const filming = action === "filmContent";
  const boosts: Boosts = {
    ...(filming && help.cameraSetUp ? { camera: true } : {}),
    ...(filming && help.contentIdea !== null ? { idea: help.contentIdea } : {}),
    ...(action === "eatFromFridge" && fridge.preppedMeals > 0 ? { preppedMeal: true } : {}),
  };
  const helpLeft: KimiHelp = {
    ...help,
    cameraSetUp: boosts.camera ? false : help.cameraSetUp,
    contentIdea: boosts.idea ? null : help.contentIdea,
    workStuffLaidOut: action === "workShift" || action === "lateNightGrind" ? false : help.workStuffLaidOut,
  };

  // With just one video, he needn't say which.
  const chosen = VIDEO_ACTIONS.includes(action) ? world.content.drafts[(request.video ?? 1) - 1] : undefined;

  const name = isHobbyAction(action) ? hobbyMeant(world, action, request.topic)?.name : undefined;
  const hobby = name === undefined ? {} : { hobby: name };

  const next: WorldState = {
    ...world,
    coins: world.coins + coinsSpent,
    mando: {
      ...world.mando,
      location: placeFor(action, world.mando.location),
      shiftsToday:
        action === "workShift" ? { date: sydneyDate(world.time), count: shiftsToday(world) + 1 } : world.mando.shiftsToday,
      activity: {
        action,
        startedAt: world.time,
        endsAt: world.time + minutes * MS_PER_MINUTE,
        ...(Object.keys(boosts).length > 0 ? { boosts } : {}),
        ...hobby,
      },
    },
    help: helpLeft,
    interests: action === "research" ? startReading(world, request.topic ?? "", request.about) : world.interests,
    content: chosen === undefined ? world.content : withVideoInHand(world, action, chosen),
    apartment: {
      ...world.apartment,
      fridge: {
        meals: fridge.meals + mealsUsed,
        // Prepped meals are some of the fridge's meals, so there can't be more of them than meals
        // (cooking the only meal left uses it up even if it was prepped).
        preppedMeals: Math.min(fridge.preppedMeals - (boosts.preppedMeal ? 1 : 0), fridge.meals + mealsUsed),
      },
    },
  };

  return { ok: true, world: action === "requestItem" ? askFor(next, request) : next, event: { type: "actionStarted", at: world.time, action, minutes, ...hobby } };
}

/** The video he posts leaves his drafts at once; the one he edits stays among them. */
function withVideoInHand({ content, time }: WorldState, action: ActionRequest["action"], chosen: Draft): ContentStats {
  if (action === "editVideo") return { ...content, editing: { filmedAt: chosen.filmedAt, since: time } };
  return { ...content, posting: { ...chosen, postedAt: time }, drafts: content.drafts.filter((draft) => draft !== chosen) };
}

/** Where Mando does the action, given where he is now. */
function placeFor(action: ActionRequest["action"], current: MandoLocation): MandoLocation {
  const place = ACTION_PLACES[action];
  if (place === "anywhere" || place.includes(current)) return current;
  return place[0] ?? current;
}
