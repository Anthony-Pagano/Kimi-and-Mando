// Kimi's view of the world: the values that fill the {{placeholders}} in
// prompts/kimi.md. See docs/design/brain-loop.md, "What goes into each prompt".
// She sees her points, Mando's money, followers and what he's doing, and the
// apartment. She never sees his thoughts or feelings: only what he says and does.

import { KIMI_ACTIONS, type ItemLocation, type KimiActionName, type WorldState } from "@kimi-mando/shared";
import { checkKimiAction, DIALS, isFun, isTalking, isWriting, kimiCost, kimiMinutes, mandoCanHear, noShiftsLeftToday, planFor, shiftsToday, toSydneyTime, videosWaiting } from "@kimi-mando/sim";
import { howItDid, notSettledText } from "../content/results-in-words";
import { longTermText, type LongTermMemory } from "../memory/long-term";
import type { ShortTermMemory } from "../memory/short-term";
import type { KimiPlaceholder } from "../prompt/prompt-file";
import { memoryText, mandoActivityText, plural, ROOM_NAMES, whenValues } from "./common";
import { describeMess } from "./feelings";
import { interestLinesForKimi } from "./interests-in-words";
import type { Situation } from "./situation";

/** What each writing action's words become. */
const WRITTEN_AS: Partial<Record<KimiActionName, string>> = { leaveNote: "note", makePlan: "plan", prepareContentIdea: "idea" };

/**
 * The actions the simulation would allow her right now. Actions that need
 * words are checked with stand-in words. Talking is left out once the
 * conversation has hit its cap. `justSpoke`: he has just spoken to her, so he
 * hears her answer whatever he's starting.
 */
export function kimiOptions(world: WorldState, talkAllowed: boolean, justSpoke = false): readonly KimiActionName[] {
  return KIMI_ACTIONS.filter((action) => {
    if (isTalking(action) && !talkAllowed) return false;
    const words = isTalking(action) || isWriting(action) ? "…" : "";
    return checkKimiAction(world, { action, words }, justSpoke) === null;
  });
}

function optionLine(action: KimiActionName): string {
  if (isFun(action)) return `- ${action} (free, ${kimiMinutes(action)} minutes): just for fun while he's out; it ends when he gets home`;
  if (action === "wait") return `- ${action} (free): say nothing and do nothing for now`;
  const cost = kimiCost(action);
  const price = cost === 0 ? "free" : plural(cost, "point");
  const writtenAs = WRITTEN_AS[action];
  const hint = writtenAs === undefined ? "" : `: your speech is written down as the ${writtenAs}, not said aloud`;
  return `- ${action} (${price}, ${kimiMinutes(action)} minutes)${hint}`;
}

/** Where an item is, as Kimi knows it: she knows what she hid. */
function itemPlace(location: ItemLocation): string {
  if (location === "hidden") return "you hid it";
  if (location === "withMando") return "with him";
  return `in the ${ROOM_NAMES[location]}`;
}

/** His latest videos that people can see, so she can too: how each did, and every word of the newest. */
function postedLines({ time, content: { posted } }: WorldState): string[] {
  const latest = posted.slice(-DIALS.video.postedForKimi);
  const newest = latest.at(-1);
  if (newest === undefined) return [];
  const { title, shots, caption } = newest.list;
  const quoted = (words: string[]) => words.filter((text) => text !== "").map((text) => `"${text}"`).join(" ");
  const onScreen = quoted(shots.map((shot) => shot.onScreen));
  return [
    "His latest videos that are up, oldest first:",
    ...latest.map((video) => {
      const how = video.result === null ? `up since ${toSydneyTime(video.upAt).label}. ${notSettledText(video, time)}` : howItDid(video);
      return `- "${video.list.title}": ${how}`;
    }),
    `In "${title}" he says: ${quoted(shots.map((shot) => shot.line)) || "nothing"}.${onScreen === "" ? "" : ` On screen: ${onScreen}.`}${caption === "" ? "" : ` Caption: "${caption}".`}`,
  ];
}

function perceptionText(world: WorldState, situation: Situation): string {
  const { help, items } = world;
  const plan = planFor(world);
  // He's off to something where he won't hear her any more: without this she'd think it's too late already.
  const lastChance = situation.justSpoke && !mandoCanHear(world) ? " He'll still hear one answer before he gets going." : "";
  return [
    ...(situation.heard === null ? [] : [`Mando just said to you: "${situation.heard}"${lastChance}`]),
    `Game controller: ${itemPlace(items.controller)}. Phone: ${itemPlace(items.phone)}.`,
    `He has ${videosWaiting(world)} filmed videos not posted yet.`,
    ...postedLines(world),
    ...interestLinesForKimi(world),
    `Weeks he's made rent: ${world.record.weeksSurvived}. Times evicted: ${world.record.evictions}.`,
    noShiftsLeftToday(world)
      ? `He's worked ${plural(shiftsToday(world), "shift")} today; the pizza shop has no more for him until tomorrow.`
      : `He's worked ${plural(shiftsToday(world), "shift")} today; the pizza shop gives him at most ${DIALS.economy.maxShiftsPerDay} a day.`,
    ...(help.note === null ? [] : [`Your note is waiting for him: "${help.note}"`]),
    ...(plan === null ? [] : [`Your plan for him today: "${plan}"`]),
    ...(help.contentIdea === null ? [] : [`Your content idea is waiting for him to film: "${help.contentIdea}"`]),
    ...(help.cameraSetUp ? ["The camera is set up for his next video."] : []),
    ...(help.workStuffLaidOut ? ["His work clothes are laid out by the door."] : []),
    ...(situation.lastRejection === null ? [] : [`Your last choice didn't work: ${situation.lastRejection}`]),
  ].join("\n");
}

function apartmentText(world: WorldState): string {
  const { mess, fridge } = world.apartment;
  const prepped = fridge.preppedMeals > 0 ? ` (${fridge.preppedMeals} prepped by you)` : "";
  return `${describeMess(mess)}, and the fridge has ${fridge.meals} meals${prepped}.`;
}

/** What goes into each {{placeholder}} of Kimi's prompt right now. */
export function kimiPromptValues(
  world: WorldState,
  memory: ShortTermMemory,
  longTerm: LongTermMemory,
  situation: Situation,
): Readonly<Record<KimiPlaceholder, string>> {
  return {
    ...whenValues(world),
    mando_money: String(world.coins),
    follower_count: String(world.content.followers),
    points_left: String(world.kimi.points),
    mando_location: ROOM_NAMES[world.mando.location],
    mando_activity: mandoActivityText(world),
    perception: perceptionText(world, situation),
    apartment_state: apartmentText(world),
    recent_memories: memoryText(memory),
    long_term_memories: longTermText(longTerm),
    available_actions_with_costs: kimiOptions(world, situation.talkAllowed, situation.justSpoke).map(optionLine).join("\n"),
  };
}
