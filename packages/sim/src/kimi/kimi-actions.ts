// Kimi's actions: checked, started and finished like Mando's. She pays points
// when she starts; her help arrives when she finishes. The simulation decides
// what's possible, and an impossible request gets a reason, never a quiet fix.
// Reasons are written to her ("you"), since she reads them in her next prompt.

import type { KimiRequest, WorldEvent, WorldState } from "@kimi-mando/shared";
import { isBig } from "../actions/catalogue";
import type { StepResult } from "../actions/finish-action";
import { DIALS } from "../config/dials";
import { clamp } from "../util/clamp";
import { isAsleep } from "../world/status";
import { isFun, isTalking, isWriting, kimiCost, kimiMinutes } from "./kimi-catalogue";
import { videosWaiting } from "../content/videos";

const MS_PER_MINUTE = 60 * 1000;

/**
 * Why Mando can't hear her right now, or null if he can: home, awake, and not in a big action.
 * `justSpoke`: he said something to her this very moment. Then he hears her answer, whatever he's starting.
 */
export function whyMandoCantHear(world: WorldState, justSpoke = false): string | null {
  if (justSpoke) return null;
  const { location, activity } = world.mando;
  if (location === "away") return "Mando is out.";
  if (isAsleep(world)) return "Mando is asleep.";
  if (activity !== null && isBig(activity.action)) {
    return `Mando is busy with ${activity.action} and won't listen until it's done.`;
  }
  return null;
}

export const mandoCanHear = (world: WorldState): boolean => whyMandoCantHear(world) === null;

/** `null` if Kimi can do this now; otherwise the reason she can't. `justSpoke`: see `whyMandoCantHear`. */
export function checkKimiAction(world: WorldState, request: KimiRequest, justSpoke = false): string | null {
  const { action, words } = request;
  const { kimi, help, items, apartment } = world;
  const hasWords = words.trim() !== "";

  if (kimi.activity !== null) return `You're busy with ${kimi.activity.action} until it's done.`;
  const cost = kimiCost(action);
  if (kimi.points < cost) return `Not enough points: ${action} costs ${cost}, you have ${kimi.points}.`;

  if (action === "wait") {
    return hasWords ? "Waiting is silent: to be heard, choose talkToMando when it's on your list. It's free." : null;
  }
  if ((isTalking(action) || isWriting(action)) && !hasWords) {
    return `${action} needs words: put them in speech.`;
  }
  if (isTalking(action)) return whyMandoCantHear(world, justSpoke);
  if (isFun(action) && world.mando.location !== "away") return "That's for when Mando is out.";

  switch (action) {
    case "leaveNote":
      return world.mando.location === "away" ? null : "Mando's home: talk to him instead of leaving a note.";
    case "prepareContentIdea":
      if (help.contentIdea !== null) return "He already has your idea; wait until he films it.";
      // Her idea stays in front of him until he next films. Written about a video that's already
      // filmed ("it just needs posting"), it would outlive the post and send him after a video that's gone.
      if (world.mando.activity?.action === "filmContent") return "He's filming right now; your idea is for his next video.";
      return videosWaiting(world) > 0 ? "He has a filmed video to post first; your idea is for the next one." : null;
    case "setUpCamera":
      return help.cameraSetUp ? "The camera's already set up." : null;
    case "layOutWorkStuff":
      return help.workStuffLaidOut ? "His work clothes are already laid out." : null;
    case "prepMeal":
      return apartment.fridge.meals - apartment.fridge.preppedMeals < 1 ? "There's no unprepped meal in the fridge." : null;
    case "hideController":
      if (items.controller === "hidden") return "The controller's already hidden.";
      return world.mando.activity?.action === "gamingMarathon" ? "He's using the controller right now." : null;
    case "playHisGame":
      return items.controller === "livingArea" ? null : "The controller isn't in the living area.";
    case "hidePhone":
      if (items.phone === "hidden") return "His phone's already hidden.";
      return items.phone === "withMando" && !isAsleep(world) ? "He has his phone on him." : null;
    default:
      return null;
  }
}

export type KimiStartResult =
  | { readonly ok: true; readonly world: WorldState; readonly event: WorldEvent | null }
  | { readonly ok: false; readonly reason: string };

/** Pays the points and starts her action. Waiting changes nothing and has no event. `justSpoke`: see `whyMandoCantHear`. */
export function startKimiAction(world: WorldState, request: KimiRequest, justSpoke = false): KimiStartResult {
  const reason = checkKimiAction(world, request, justSpoke);
  if (reason !== null) return { ok: false, reason };
  const { action, words } = request;
  if (action === "wait") return { ok: true, world, event: null };

  const next: WorldState = {
    ...world,
    kimi: {
      points: world.kimi.points - kimiCost(action),
      activity: { action, words, startedAt: world.time, endsAt: world.time + kimiMinutes(action) * MS_PER_MINUTE },
    },
  };
  return { ok: true, world: next, event: { type: "kimiActionStarted", at: world.time, action, words } };
}

/** Her action's results arrive, and she's free again. */
export function finishKimiAction(world: WorldState): StepResult {
  const activity = world.kimi.activity;
  if (activity === null) throw new Error("finishKimiAction called while Kimi is idle");
  const { action, words } = activity;
  const { help, apartment, items } = world;
  const messRules = DIALS.apartment.mess;

  const done = { ...world, kimi: { ...world.kimi, activity: null } };
  const next: WorldState = (() => {
    switch (action) {
      case "leaveNote":
        return { ...done, help: { ...help, note: words } };
      case "makePlan":
        return { ...done, help: { ...help, plan: { text: words, madeAt: world.time } } };
      case "prepareContentIdea":
        return { ...done, help: { ...help, contentIdea: words } };
      case "setUpCamera":
        return { ...done, help: { ...help, cameraSetUp: true } };
      case "layOutWorkStuff":
        return { ...done, help: { ...help, workStuffLaidOut: true } };
      case "prepMeal": {
        // One of the fridge's meals becomes a prepped one; the meal count stays the same.
        // If he ate the last unprepped meal while she was prepping, there's nothing left to prep.
        const { meals, preppedMeals } = apartment.fridge;
        if (meals - preppedMeals < 1) return done;
        return { ...done, apartment: { ...apartment, fridge: { meals, preppedMeals: preppedMeals + 1 } } };
      }
      case "tidyApartment": {
        const mess = clamp(apartment.mess + DIALS.kimiActions.tidyApartment.mess, messRules.min, messRules.max);
        return { ...done, apartment: { ...apartment, mess } };
      }
      case "hideController":
        return { ...done, items: { ...items, controller: "hidden" } };
      case "hidePhone":
        return { ...done, items: { ...items, phone: "hidden" } };
      default:
        // Talking: the words were heard when she started. Her own fun leaves nothing behind.
        return done;
    }
  })();
  return { world: next, events: [{ type: "kimiActionFinished", at: world.time, action, words }] };
}
