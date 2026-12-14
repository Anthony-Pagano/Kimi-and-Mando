// The rules a run must never break, checked against any world state. The
// simulation is built so these can't happen; this is the alarm if one does
// (roadmap step 5: "nothing breaks the rules"). Each break is a plain sentence.

import type { MandoActionName, WorldState } from "@kimi-mando/shared";
import { ACTION_PLACES } from "../actions/catalogue";
import { DIALS } from "../config/dials";
import { shiftsToday } from "../actions/shifts";
import { interestsOf, researchToday } from "../interests/interests";
import { weeklyPoints } from "../kimi/kimi-catalogue";
import { weeklyLuckCap } from "../luck/weekly-luck";

/** Whether an action takes Mando out of the apartment, from the list of where each one happens. */
const happensOutside = (action: MandoActionName): boolean => ACTION_PLACES[action].includes("away");
const PHONE_ACTIONS: readonly string[] = ["scrollPhone", "checkFollowerStats"];

/**
 * One broken rule. `rule` names which rule and stays the same while the numbers
 * change, so a run can report a lasting break once; `detail` says what it is now.
 */
export interface RuleBreak {
  readonly rule: string;
  readonly detail: string;
}

/** Inside the range, and a real number: NaN fails this, where `value < min || value > max` would let it through. */
const within = (value: number, min: number, max: number) => value >= min && value <= max;

/** Every rule the world breaks right now; empty if none. */
export function ruleBreaks(world: WorldState): RuleBreak[] {
  const breaks: RuleBreak[] = [];
  const broken = (rule: string, detail: string) => breaks.push({ rule, detail });
  const { mando, kimi, apartment, content, items } = world;
  const { min, max } = DIALS.needs;
  const activity = mando.activity?.action;

  for (const [need, value] of Object.entries(mando.needs)) {
    if (!within(value, min, max)) broken(`${need} in range`, `Mando's ${need} is ${value}, outside ${min} to ${max}.`);
  }
  const mess = DIALS.apartment.mess;
  if (!within(apartment.mess, mess.min, mess.max)) {
    broken("mess in range", `The mess is ${apartment.mess}, outside ${mess.min} to ${mess.max}.`);
  }
  const shifts = shiftsToday(world);
  const maxShifts = DIALS.economy.maxShiftsPerDay;
  if (shifts > maxShifts) broken("shifts per day", `Mando worked ${shifts} shifts today; the shop gives at most ${maxShifts}.`);
  if (!(world.coins >= 0)) broken("coins not negative", `Mando has ${world.coins} coins.`);

  const budget = weeklyPoints(world.fortune);
  if (!(kimi.points >= 0)) broken("points not negative", `Kimi has ${kimi.points} points.`);
  if (kimi.points > budget) broken("points within budget", `Kimi has ${kimi.points} points, more than her weekly budget of ${budget}.`);

  const luckCap = weeklyLuckCap(world.fortune);
  if (world.luck.positiveThisWeek > luckCap) {
    broken("luck within the cap", `Positive luck this week is ${world.luck.positiveThisWeek}, above the cap of ${luckCap}.`);
  }

  const { meals, preppedMeals } = apartment.fridge;
  if (preppedMeals > meals) broken("prepped meals are meals", `The fridge has ${preppedMeals} prepped meals but only ${meals} meals.`);
  if (meals > DIALS.apartment.fridge.capacityMeals) broken("fridge capacity", `The fridge has ${meals} meals, more than it holds.`);
  const { maxDrafts } = DIALS.video;
  const kept = content.drafts.length + (content.live?.goingUp.length ?? 0);
  if (kept > maxDrafts) broken("drafts within the limit", `Mando has ${kept} videos to post or on their way up, more than ${maxDrafts}.`);
  const { weeklyCoins } = DIALS.video;
  if (content.earnedThisWeek > weeklyCoins) broken("videos within the cap", `His videos paid ${content.earnedThisWeek} coins this week, more than ${weeklyCoins}.`);
  const { editing } = content;
  if (editing !== null && !content.drafts.some(({ filmedAt }) => filmedAt === editing.filmedAt)) broken("editing one of his drafts", "Mando is editing a video he doesn't have.");

  const interests = interestsOf(world).length;
  if (interests > DIALS.interests.most) broken("interests within the limit", `Mando has ${interests} interests, more than ${DIALS.interests.most}.`);
  const strayHobby = world.interests.topics.find(({ hobby, status }) => hobby !== undefined && status !== "interest");
  if (strayHobby !== undefined) broken("a hobby is an interest", `${strayHobby.name} is a hobby but not on his list.`);
  const places = (world.workshop?.items ?? []).filter(({ state }) => state === "here").map(({ place }) => place);
  if (new Set(places).size !== places.length || places.length > DIALS.interests.hobbies.items.places) broken("hobby items have a place each", "Two of the things for his hobbies are in the same place.");
  const lookedUp = researchToday(world);
  if (lookedUp > DIALS.interests.perDay) broken("research per day", `Mando looked up ${lookedUp} things today, more than ${DIALS.interests.perDay}.`);

  if (activity === "gamingMarathon" && items.controller === "hidden") broken("gaming needs the controller", "Mando is gaming but the controller is hidden.");
  if (activity !== undefined && PHONE_ACTIONS.includes(activity) && items.phone !== "withMando") {
    broken("phone actions need the phone", `Mando is using his phone (${activity}) but doesn't have it.`);
  }
  if (mando.location === "away" && (activity === undefined || !happensOutside(activity))) {
    broken("away only for what happens outside", "Mando is away but not doing anything that happens outside.");
  }
  return breaks;
}
