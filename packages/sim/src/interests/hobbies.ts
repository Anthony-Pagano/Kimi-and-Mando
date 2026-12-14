// An interest he sticks with becomes a hobby, and he gets better at it
// (docs/design/hobbies.md, "Part 2"). Looking it up, doing it, videos about it
// and Kimi cheering him on all give points; enough points is a new level, and a
// level gives him new things to do. Left alone, it slowly goes the other way.

import type { ActionRequest, ContentOutcome, EpochMs, Hobby, MandoActionName, PostedVideo, Topic, WorldState } from "@kimi-mando/shared";
import type { StepResult } from "../actions/finish-action";
import { sydneyDate } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { currentScore, findTopic, interestsOf, MS_PER_DAY, reached, sameTopic, withTopic } from "./topics";

/** What gives points, and how often it counts in a day is in the dials. */
export type Effort = "research" | "video" | "practice" | "cheer";

const { hobbies: RULES } = DIALS.interests;
const NOT_YET_TODAY = { research: 0, video: 0, practice: 0, cheer: 0 };

/** A topic that's a hobby. */
export type HobbyTopic = Topic & { readonly hobby: Hobby };
const isHobby = (topic: Topic | undefined): topic is HobbyTopic => topic?.hobby !== undefined;

/** His hobbies, the one he likes best first. */
export const hobbiesOf = (world: WorldState): readonly HobbyTopic[] => interestsOf(world).filter(isHobby);

/** "Curious" for level 1, up to "Master" for level 5. */
export const levelName = (level: number): string => RULES.levels[level - 1]?.name ?? "";

/** How many points a level takes; null if there's no such level. */
export const pointsFor = (level: number): number | null => RULES.levels[level - 1]?.points ?? null;

const levelFor = (points: number): number => RULES.levels.filter((level) => points >= level.points).length;

/** What his points are worth by now: after a few days without any they go down. */
export function currentPoints({ points, touchedAt }: Hobby, now: EpochMs): number {
  const { afterDays, perDay } = RULES.neglect;
  const days = (now - touchedAt) / MS_PER_DAY;
  return Math.max(0, points - Math.max(0, days - afterDays) * perDay);
}

/** The topic at another level, if its points say so, with the event for it. */
function atItsLevel(world: WorldState, topic: HobbyTopic): StepResult {
  const at = world.time;
  const { hobby } = topic;
  const level = levelFor(currentPoints(hobby, at));
  if (level === hobby.level) return { world: withTopic(world, topic), events: [] };
  const up = level > hobby.level;
  const moved: Topic = { ...topic, hobby: { ...hobby, level }, milestones: reached(topic, { at, type: up ? "levelUp" : "levelDown", level }) };
  return { world: withTopic(world, moved), events: [{ type: "hobbyLevel", at, topic: topic.name, level, name: levelName(level), up }] };
}

function give(world: WorldState, topic: HobbyTopic, points: number, change: Partial<Hobby> = {}): StepResult {
  const hobby: Hobby = { ...topic.hobby, ...change, points: currentPoints(topic.hobby, world.time) + points, touchedAt: world.time };
  return atItsLevel(world, { ...topic, hobby });
}

/** Points for something he did, or Kimi said, about a hobby. Nothing if it isn't one, or if that has counted often enough today. */
export function earn(world: WorldState, name: string, what: Effort): StepResult {
  const topic = findTopic(world, name);
  if (!isHobby(topic)) return { world, events: [] };
  const date = sydneyDate(world.time);
  const today = topic.hobby.today.date === date ? topic.hobby.today : { date, ...NOT_YET_TODAY };
  // The first time in a day gives the first number, the second time the second, and after the last there's nothing.
  const points = RULES.points[what][today[what]] ?? 0;
  if (points === 0) return { world, events: [] };
  const counted = { ...today, [what]: today[what] + 1 };
  // Kind words help, but only doing something himself starts the days without any again. What he has lost since then isn't taken off yet, as it would be taken off twice.
  if (what === "cheer") return atItsLevel(world, { ...topic, hobby: { ...topic.hobby, points: topic.hobby.points + points, today: counted } });
  return give(world, topic, points, { today: counted });
}

/** It's decided how a video did: that's noted with the topic it's about, and a hobby gets more points if it did well. */
export function videoTurnedOut(before: WorldState, { about, postedAt, likes }: PostedVideo, result: ContentOutcome): StepResult {
  const known = about === undefined ? undefined : findTopic(before, about.topic);
  if (known === undefined) return { world: before, events: [] };
  const topic: Topic = { ...known, videos: (known.videos ?? []).map((video) => (video.postedAt === postedAt ? { ...video, likes, result } : video)) };
  const world = withTopic(before, topic);
  const points = RULES.videoResult[result];
  return isHobby(topic) && points > 0 ? give(world, topic, points) : { world, events: [] };
}

/** He has done it: points, and it keeps the interest itself warm. It never ends up too cold to keep: he has just done it. */
export function practised(world: WorldState, name: string): StepResult {
  const topic = findTopic(world, name);
  if (topic === undefined || topic.status !== "interest") return { world, events: [] };
  return earn(withTopic(world, { ...topic, score: Math.max(DIALS.interests.fading.below, currentScore(topic, world.time)), touchedAt: world.time }), name, "practice");
}

/** Has he stuck with it for long enough? Videos count too: that's how he mostly comes back to something. */
function isReady(topic: Topic, now: EpochMs): boolean {
  const { times, scoreFrom, daysOnList } = RULES.becomes;
  const since = topic.milestones.findLast(({ type }) => type === "kept")?.at ?? now;
  return topic.ratings.length + (topic.videos?.length ?? 0) >= times && currentScore(topic, now) >= scoreFrom && now - since >= daysOnList * MS_PER_DAY;
}

/** At every step: interests that have become hobbies, and levels lost by leaving one alone. */
export function updateHobbies(before: WorldState): StepResult {
  const at = before.time;
  let world = before;
  const events: StepResult["events"][number][] = [];
  for (const topic of interestsOf(before)) {
    if (isHobby(topic)) {
      const step = atItsLevel(world, topic);
      // Only when something changed, so the world stays the same object while nothing does.
      if (step.events.length > 0) world = step.world;
      events.push(...step.events);
    } else if (isReady(topic, at)) {
      const hobby: Hobby = { since: at, points: 0, level: 1, touchedAt: at, today: { date: "", ...NOT_YET_TODAY } };
      world = withTopic(world, { ...topic, hobby, milestones: reached(topic, { at, type: "hobby" }) });
      events.push({ type: "hobbyStarted", at, topic: topic.name });
    }
  }
  return { world, events };
}

/** The things he can do for a hobby, with the level each takes. */
export type HobbyAction = keyof typeof RULES.actionsFrom;
export const isHobbyAction = (action: MandoActionName): action is HobbyAction => Object.hasOwn(RULES.actionsFrom, action);

/** Which hobby he means: the one he names, or the only one it can be. */
export function hobbyMeant(world: WorldState, action: HobbyAction, name: string | undefined): HobbyTopic | undefined {
  const all = hobbiesOf(world);
  if (name !== undefined && name.trim() !== "") return all.find((topic) => sameTopic(topic.name, name));
  const able = all.filter(({ hobby }) => hobby.level >= RULES.actionsFrom[action]);
  return able.length === 1 ? able[0] : undefined;
}

/** Why he can't do that for that hobby now; null if he can. */
export function whyNotHobby(world: WorldState, action: HobbyAction, { topic: name }: ActionRequest): string | null {
  const all = hobbiesOf(world);
  if (all.length === 0) return "He has no hobby yet.";
  const from = RULES.actionsFrom[action];
  const meant = hobbyMeant(world, action, name);
  if (meant === undefined) {
    if (name !== undefined && name.trim() !== "") return `${name.trim()} isn't a hobby of his.`;
    const able = all.filter(({ hobby }) => hobby.level >= from);
    return able.length === 0 ? `He isn't good enough at any hobby for that: it takes a ${levelName(from)}.` : `Say which hobby, as the "topic": ${able.map((topic) => topic.name).join(", ")}.`;
  }
  return meant.hobby.level < from ? `He isn't good enough at ${meant.name} for that: it takes "${levelName(from)}", and he's "${levelName(meant.hobby.level)}".` : null;
}
