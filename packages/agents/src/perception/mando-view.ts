// Mando's view of the world: the values that fill the {{placeholders}} in
// prompts/mando.md. See docs/design/brain-loop.md, "What goes into each prompt"
// and "Privacy rules". He sees what his own actions cost him in coins. He never
// sees luck, fortune, Kimi's points or what hers cost, and never learns an
// item was hidden: he only notices he can't find it.

import { MANDO_ACTIONS, type ItemLocation, type KimiActionName, type MandoActionName, type WorldState } from "@kimi-mando/shared";
import { actionPrice, canAskFor, checkAction, DIALS, hobbiesOf, isHobbyAction, lengthRange, noShiftsLeftToday, planFor, sydneyDate, VIDEO_ACTIONS, videosKept } from "@kimi-mando/sim";
import type { NeedsDisplay } from "../config/settings";
import { notSettledText } from "../content/results-in-words";
import { longTermText, type LongTermMemory } from "../memory/long-term";
import type { ShortTermMemory } from "../memory/short-term";
import type { MandoPlaceholder } from "../prompt/prompt-file";
import { memoryText, mandoActivityText, plural, ROOM_NAMES, whenValues } from "./common";
import { interestLinesForMando } from "./interests-in-words";
import { describeConfidence, describeMess, describeNeeds, isGroggy } from "./feelings";
import type { Situation } from "./situation";

/** An action Mando can do now, with how long it can last. */
export interface Option {
  readonly action: MandoActionName;
  readonly minutes: { readonly min: number; readonly max: number };
  /** For posting and editing: the videos he can do it to, counting from 1. */
  readonly videos?: readonly number[];
  /** For what he does for a hobby, or asks for: which ones he can do it for. */
  readonly hobbies?: readonly string[];
}

/**
 * The actions the simulation would allow right now. Range actions are checked
 * at their shortest length, and posting and editing with each of his videos.
 * Talking to Kimi is left out once the conversation has hit its cap.
 */
export function availableOptions(world: WorldState, talkAllowed = true): readonly Option[] {
  return MANDO_ACTIONS.flatMap((action): readonly Option[] => {
    if (action === "talkToKimi" && !talkAllowed) return [];
    const minutes = lengthRange(action);
    const request = { action, ...(minutes.min === minutes.max ? {} : { minutes: minutes.min }) };
    if (VIDEO_ACTIONS.includes(action)) {
      const videos = world.content.drafts.map((_, i) => i + 1).filter((video) => checkAction(world, { ...request, video }) === null);
      return videos.length === 0 ? [] : [{ action, minutes, videos }];
    }
    if (action === "requestItem") {
      const hobbies = canAskFor(world).map(({ hobby }) => hobby).filter((topic) => checkAction(world, { ...request, topic, about: "anything" }) === null);
      return hobbies.length === 0 ? [] : [{ action, minutes, hobbies }];
    }
    if (isHobbyAction(action)) {
      const hobbies = hobbiesOf(world).map(({ name }) => name).filter((topic) => checkAction(world, { ...request, topic }) === null);
      return hobbies.length === 0 ? [] : [{ action, minutes, hobbies }];
    }
    // Any topic will do to see whether he could look something up at all.
    const asked = action === "research" ? { ...request, topic: "anything", again: true } : request;
    return checkAction(world, asked) === null ? [{ action, minutes }] : [];
  });
}

/** What Kimi is visibly busy with, as he'd see it. Hiding things and notes aren't here: he never sees those. */
const KIMI_SEEN_DOING: Partial<Record<KimiActionName, string>> = {
  tidyApartment: "tidying the apartment",
  prepMeal: "prepping a meal",
  setUpCamera: "setting up the camera",
  layOutWorkStuff: "laying out your work clothes",
  makePlan: "working on a plan for you",
  prepareContentIdea: "working on a content idea for you",
};

/** Where an item is, as Mando knows it. "hidden" reads as "can't find it". */
function itemPlace(location: ItemLocation): string {
  if (location === "hidden") return "you can't find it";
  if (location === "withMando") return "with you";
  return `in the ${ROOM_NAMES[location]}`;
}

function feelingsText(world: WorldState, display: NeedsDisplay): string {
  return [
    ...describeNeeds(world.mando.needs, display),
    `Money: ${describeConfidence(world.mando.belief, world.fortune)}`,
    ...(isGroggy(world) ? ["groggy, you only just woke up"] : []),
  ].join("; ");
}

/** What Kimi has said, done and left for him. */
function kimiLines(world: WorldState, heard: string | null): string[] {
  const { help, kimi, mando } = world;
  const plan = planFor(world);
  const doing = kimi.activity === null ? undefined : KIMI_SEEN_DOING[kimi.activity.action];
  return [
    ...(heard === null ? [] : [`Kimi just said to you: "${heard}"`]),
    ...(doing === undefined ? [] : [`Kimi is ${doing}.`]),
    ...(help.note !== null && mando.location !== "away" ? [`Kimi left you a note: "${help.note}"`] : []),
    ...(plan === null ? [] : [`Kimi's plan for today: "${plan}"`]),
    ...(help.contentIdea === null ? [] : [`Kimi has a content idea for you: "${help.contentIdea}"`]),
    ...(help.cameraSetUp ? ["Kimi has set up the camera for your next video."] : []),
    ...(help.workStuffLaidOut ? ["Your work clothes are laid out by the door."] : []),
  ];
}

/** His videos that aren't up yet, and those whose result is still to come. Their views he only sees by checking his stats. */
function videoLines(world: WorldState): string[] {
  const { footage, drafts, posting, editing, live, posted } = world.content;
  const { maxDrafts, maxPostsPerDay, postedKept } = DIALS.video;
  const sentAll = live !== null && live.sent.date === sydneyDate(world.time) && live.sent.count >= maxPostsPerDay;
  const open = drafts.find(({ filmedAt }) => filmedAt === editing?.filmedAt);
  const ready = drafts.filter((draft) => draft !== open && draft.refused === undefined);
  return [
    ...(drafts.length === 0 ? ["You have no videos to post."] : []),
    ...ready.map(({ list: { title }, lookedOver }) => (lookedOver ? `"${title}" is ready to post.` : `You filmed "${title}", but you haven't looked back over it yet.`)),
    ...(open === undefined ? [] : [`You're still editing "${open.list.title}".`]),
    ...drafts.flatMap(({ list, refused }) => (refused === undefined ? [] : [`Instagram wouldn't take "${list.title}": ${refused}. Edit it to change that, or bin it.`])),
    ...drafts.flatMap(({ list, tooMuchLike }) => (tooMuchLike === undefined ? [] : [`"${list.title}" is a lot like "${tooMuchLike.title}", which you already have. It's up to you what you do with it.`])),
    ...(videosKept(world) < maxDrafts ? [] : [`You have ${maxDrafts} videos waiting, the most you can keep: post or bin one before you film again.`]),
    ...(footage === null ? [] : ["You're still putting together the last video you filmed."]),
    ...(posting === null ? [] : [`Your video "${posting.list.title}" is still going up.`]),
    ...(live?.goingUp.map(({ list }) => `"${list.title}" is on its way up to Instagram.`) ?? []),
    ...posted.filter(({ result }) => result === null).slice(-postedKept).map((video) => `"${video.list.title}" is up on Instagram. ${notSettledText(video, world.time)}.`),
    ...(live === null || live.working ? [] : ["Instagram isn't working at the moment, so you can't post."]),
    ...(sentAll ? [`You've posted ${maxPostsPerDay} videos today, the most you can in one day.`] : []),
  ];
}

function perceptionText(world: WorldState, situation: Situation): string {
  const { apartment, items, content } = world;
  const { meals, preppedMeals } = apartment.fridge;
  const prepped = preppedMeals > 0 ? `, ${preppedMeals} of them prepped by Kimi` : "";
  return [
    ...kimiLines(world, situation.heard),
    `The apartment is ${describeMess(apartment.mess)}. The fridge has ${meals} meals${prepped}.`,
    `Game controller: ${itemPlace(items.controller)}. Phone: ${itemPlace(items.phone)}.`,
    `You have ${content.followers} followers.`,
    ...videoLines(world),
    ...interestLinesForMando(world, availableOptions(world).some(({ action }) => action === "research")),
    ...(noShiftsLeftToday(world) ? ["The pizza shop has no more shifts for you today."] : []),
    `Weeks you've made rent: ${world.record.weeksSurvived}. Times evicted: ${world.record.evictions}.`,
    ...(situation.lastRejection === null ? [] : [`Your last choice didn't work: ${situation.lastRejection}`]),
  ].join("\n");
}

/** What an action is, where its name doesn't say enough. */
const EXPLAINED: Partial<Record<MandoActionName, string>> = {
  editVideo: "reopen a video to rewrite, cut or bin it",
  research: 'look into something online, anything you like: say the "topic" (for more about one of your interests, its name as it is and the rest in "about")',
  practiseHobby: "do some of it at home",
  hobbyTrip: "go out and do it",
  teachKimi: "show Kimi how it's done",
  requestItem: "have something made for the flat that goes with a hobby",
};

/** The food that's in the price of an outing: its name doesn't say so. How much it fills him up is in dials.ts. */
const FOOD_INCLUDED: Partial<Record<MandoActionName, string>> = { shoppingSpree: "lunch included", arcadeTrip: "snack included" };

/** One line of his list: the action, how long it takes, what it costs him if it isn't free, any food in the price, and which videos he can choose. */
function optionLine({ action, minutes: { min, max }, videos, hobbies }: Option, world: WorldState): string {
  const price = actionPrice(action);
  const food = FOOD_INCLUDED[action];
  const explained = EXPLAINED[action];
  const choices = videos?.map((video) => `${video} for "${world.content.drafts[video - 1]?.list.title}"`).join(", ");
  // What he asks for costs more the better he is, so each hobby has its own price.
  const prices = action === "requestItem" ? canAskFor(world) : [];
  const withPrice = (name: string): string => {
    const asked = prices.find(({ hobby }) => hobby === name);
    return asked === undefined ? name : `${name} (you pay ${plural(asked.price, "coin")})`;
  };
  const basics = [
    min === max ? `${min} minutes` : `choose ${min} to ${max} minutes, in steps of ${DIALS.time.tickMinutes}`,
    ...(price > 0 ? [`you pay ${plural(price, "coin")}`] : []),
    ...(food === undefined ? [] : [food]),
  ].join(", ");
  // A semicolon before the longer parts: they have commas of their own.
  const details = [
    basics,
    ...(explained === undefined ? [] : [explained]),
    ...(choices === undefined ? [] : [`say which "video": ${choices}`]),
    ...(hobbies === undefined ? [] : [`say which hobby as the "topic": ${hobbies.map(withPrice).join(", ")}`]),
    ...(action === "requestItem" ? ['say what it should be as the "about"'] : []),
  ];
  return `- ${action} (${details.join("; ")})`;
}

/** What goes into each {{placeholder}} of Mando's prompt right now. */
export function mandoPromptValues(
  world: WorldState,
  memory: ShortTermMemory,
  longTerm: LongTermMemory,
  situation: Situation,
  display: NeedsDisplay,
): Readonly<Record<MandoPlaceholder, string>> {
  return {
    ...whenValues(world),
    money: String(world.coins),
    needs_as_feelings: feelingsText(world, display),
    location: ROOM_NAMES[world.mando.location],
    current_activity: mandoActivityText(world),
    perception: perceptionText(world, situation),
    recent_memories: memoryText(memory),
    long_term_memories: longTermText(longTerm),
    available_actions: availableOptions(world, situation.talkAllowed).map((option) => optionLine(option, world)).join("\n"),
  };
}
