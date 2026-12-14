// Facts about each of Mando's actions: where it happens, and its numbers from
// the dials. See docs/design/needs-and-actions.md, "Mando: big actions" and
// "Mando: small actions".

import type { Activity, MandoActionName, MandoLocation } from "@kimi-mando/shared";
import { DIALS, type Range } from "../config/dials";

/**
 * Where an action happens. A list of places: if Mando is already in one he
 * stays, otherwise he goes to the first. "anywhere": he stays where he is.
 */
export type Place = readonly MandoLocation[] | "anywhere";

export const ACTION_PLACES: Readonly<Record<MandoActionName, Place>> = {
  workShift: ["away"],
  lateNightGrind: ["bedroom"],
  filmContent: ["bedroom", "livingArea"],
  gamingMarathon: ["livingArea"],
  sleep: ["bedroom"],
  // "Whole apartment" in the design; he ends up in the living area.
  deepClean: ["livingArea"],
  groceryRun: ["away"],
  beachTrip: ["away"],
  shoppingSpree: ["away"],
  arcadeTrip: ["away"],
  eatFromFridge: ["kitchen"],
  cookMeal: ["kitchen"],
  eatInstantNoodles: ["kitchen"],
  orderTakeout: "anywhere",
  shower: ["bathroom"],
  scrollPhone: "anywhere",
  watchTv: ["livingArea"],
  // "Bedroom or couch" in the design; the couch is in the living area.
  nap: ["bedroom", "livingArea"],
  postContent: "anywhere",
  editVideo: ["bedroom"],
  checkFollowerStats: "anywhere",
  // On the computer at his desk, so it works while his phone is hidden.
  research: ["bedroom"],
  practiseHobby: ["livingArea"],
  hobbyTrip: ["away"],
  teachKimi: ["livingArea"],
  requestItem: ["bedroom"],
  doDishes: ["kitchen"],
  talkToKimi: "anywhere",
  searchForItem: "anywhere",
  // The boxes pile up in the living area.
  movingOut: ["livingArea"],
};

/** Actions done to one of his videos, where he says which. */
export const VIDEO_ACTIONS: readonly MandoActionName[] = ["postContent", "editVideo"];

/** Actions that happen to Mando, never chosen by him (moving out after an eviction). */
export const FORCED_ACTIONS: readonly MandoActionName[] = ["movingOut"];
export const isForced = (action: MandoActionName): boolean => FORCED_ACTIONS.includes(action);

/** The one-off effects an action can have (see the key list in dials.ts). */
export type EffectKey = "hunger" | "energy" | "cleanliness" | "boredom" | "mess" | "coins" | "fridgeMeals";

/**
 * The shape every action's dial entry shares. Each entry has different keys (a
 * shift has `coins`, a shower doesn't), so here every effect is optional. That
 * lets one function read any of them, with `?? 0` for the ones that are missing.
 */
interface ActionDial extends Partial<Record<EffectKey | "boredomPerHour" | "energyPerHour", number>> {
  readonly big: boolean;
  readonly minutes: number | Range;
  readonly asleep?: boolean;
  readonly daytimeOnly?: boolean;
}

function dial(action: MandoActionName): ActionDial {
  return DIALS.mandoActions[action];
}

/** An action's one-off effect on `key`, or 0 if it has none. */
export function effect(action: MandoActionName, key: EffectKey): number {
  return dial(action)[key] ?? 0;
}

/** What the action costs him in coins, paid as it starts; 0 if it's free or earns him something. */
export function actionPrice(action: MandoActionName): number {
  return Math.max(0, -effect(action, "coins"));
}

/** The action's own boredom rate per hour, if it has one (it replaces the idle rate). */
export function boredomRate(action: MandoActionName): number | undefined {
  return dial(action).boredomPerHour;
}

/** The boredom rate while doing this activity: Kimi's camera set-up makes filming more fun. */
export function activityBoredomRate(activity: Activity): number | undefined {
  if (activity.boosts?.camera) return DIALS.kimiActions.setUpCamera.filmingBoredomPerHour;
  return boredomRate(activity.action);
}

/** The action's own energy rate per hour, if it has one (a nap's is 0). */
export function energyRate(action: MandoActionName): number | undefined {
  return dial(action).energyPerHour;
}

/** Big actions can't be interrupted and Kimi can't talk him out of them (brain-loop.md). */
export function isBig(action: MandoActionName): boolean {
  return dial(action).big;
}

/** Whether Mando is asleep while doing it (sleep, nap). */
export function sleepsDuring(action: MandoActionName): boolean {
  return dial(action).asleep === true;
}

/** Whether he can only set off for it during the day (DIALS.outings). */
export function isDaytimeOnly(action: MandoActionName): boolean {
  return dial(action).daytimeOnly === true;
}

/** How long the action can last, in minutes. A fixed length gives min = max. */
export function lengthRange(action: MandoActionName): Range {
  const minutes = dial(action).minutes;
  return typeof minutes === "number" ? { min: minutes, max: minutes } : minutes;
}
