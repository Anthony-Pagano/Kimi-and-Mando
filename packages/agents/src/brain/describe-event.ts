// World events as short past-tense lines: as Mando sees them (for his memory),
// as Kimi sees them (for hers), and in full for the run log.
// Mando never learns about her points or that she hid something; Kimi never
// learns whether he worked out she hid it, unless he says so.

import type { KimiActionName, WorldEvent, WorldState } from "@kimi-mando/shared";
import { isAsleep } from "@kimi-mando/sim";

/** Kimi's finished actions that Mando notices when he's home and awake. */
const KIMI_SEEN_DONE: Partial<Record<KimiActionName, string>> = {
  tidyApartment: "Kimi tidied the apartment",
  prepMeal: "Kimi prepped a meal for you",
  setUpCamera: "Kimi set up the camera for you",
  layOutWorkStuff: "Kimi laid out your work clothes",
  makePlan: "Kimi made a plan for you",
  prepareContentIdea: "Kimi came up with a content idea for you",
};

/** The events about Mando himself, worded without a subject ("started workShift"). */
function mandoOwn(event: WorldEvent): string | null {
  switch (event.type) {
    case "actionStarted":
      return `started ${event.action} (${event.minutes} min)`;
    case "actionFinished":
      return `finished ${event.action}`;
    case "contentPosted":
      return `posted a video: ${event.outcome}, +${event.coins} coins, +${event.followers} followers`;
    case "statsChecked":
      return `checked stats: ${event.followers} followers, +${event.gained} since the last check`;
    case "itemFound":
      return `found the ${event.item}`;
    default:
      return null;
  }
}

/** The event as Mando experiences it, or null if he doesn't notice it. `world` is the world after it. */
export function eventForMando(event: WorldEvent, world: WorldState): string | null {
  if (event.type === "itemFound") return event.caughtKimi ? `found the ${event.item}, and worked out Kimi hid it` : `found the ${event.item}`;
  if (event.type === "kimiActionFinished") {
    const seen = world.mando.location !== "away" && !isAsleep(world);
    return seen ? (KIMI_SEEN_DONE[event.action] ?? null) : null;
  }
  return mandoOwn(event);
}

/** The event as Kimi experiences it, or null if it isn't worth remembering. */
export function eventForKimi(event: WorldEvent): string | null {
  switch (event.type) {
    case "kimiActionStarted":
      return `you started ${event.action}`;
    case "kimiActionFinished":
      return `you finished ${event.action}`;
    case "newWeek":
      return `a new week began: you have ${event.points} points`;
    case "itemFound":
      return `Mando found the ${event.item}`;
    case "statsChecked":
      return `Mando checked his stats: ${event.followers} followers, +${event.gained} since the last check`;
    default: {
      const own = mandoOwn(event);
      return own === null ? null : `Mando ${own}`;
    }
  }
}

/** The event in full, for the person reading the log. */
export function eventForLog(event: WorldEvent): string {
  switch (event.type) {
    case "kimiActionStarted":
      return `Kimi started ${event.action}`;
    case "kimiActionFinished":
      return `Kimi finished ${event.action}`;
    case "newWeek":
      return `a new week began: Kimi has ${event.points} points`;
    case "itemFound":
      return `Mando found the ${event.item} (${event.searching ? "searching" : "by chance"})${event.caughtKimi ? ", and worked out Kimi hid it" : ""}`;
    default:
      return `Mando ${mandoOwn(event) ?? event.type}`;
  }
}
