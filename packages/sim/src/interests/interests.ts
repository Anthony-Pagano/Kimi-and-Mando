// What Mando looks up, and the few things he keeps (docs/design/interests.md).
// Only the rules are here: searching, reading and making up his mind are AI
// calls outside the simulation. What he's looking up waits in the world until
// they answer, so a restart or an AI that's down loses nothing:
//   1. he sits down to look something up (start-action.ts): `reading`;
//   2. when he's done, the pages have been read for him: foundOut;
//   3. he rates it: rateTopic. Or it came to nothing: gotNowhere;
//   4. he may want to keep it: keepInterest or passOnInterest.

import type { EpochMs, Findings, Interests, Milestone, Reading, Topic, VideoAbout, WorldState } from "@kimi-mando/shared";
import type { StepResult } from "../actions/finish-action";
import { sydneyDate } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { clamp } from "../util/clamp";
import { STARTER_TOPICS } from "./starter-topics";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** "  Rock   Climbing" and "rock climbing" are the same topic. */
const plain = (name: string): string => name.trim().replace(/\s+/g, " ").toLowerCase();
export const sameTopic = (one: string, other: string): boolean => plain(one) === plain(other);

export const findTopic = ({ interests }: WorldState, name: string): Topic | undefined => interests.topics.find((topic) => sameTopic(topic.name, name));

/** How much he likes it by now: an interest he leaves alone slowly loses points. */
export function currentScore({ score, status, touchedAt }: Topic, now: EpochMs): number {
  if (status !== "interest") return score;
  const { afterDays, perDay } = DIALS.interests.fading;
  const days = (now - touchedAt) / MS_PER_DAY;
  return Math.max(DIALS.interests.score.min, score - Math.max(0, days - afterDays) * perDay);
}

/** What's on his list, best liked first. */
export const interestsOf = ({ interests, time }: WorldState): readonly Topic[] =>
  interests.topics.filter(({ status }) => status === "interest").sort((a, b) => currentScore(b, time) - currentScore(a, time));

/** How often he has looked something up today (Sydney). */
export const researchToday = ({ interests: { today }, time }: WorldState): number => (today.date === sydneyDate(time) ? today.count : 0);

/** Something everyday he hasn't looked up yet, or null once he has done them all. It changes each day and each time he looks something up, never by itself in between. */
export function randomTopic(world: WorldState): string | null {
  const left = STARTER_TOPICS.filter((name) => findTopic(world, name) === undefined);
  // Days since 1970: a number that goes up by one each day.
  const day = Date.parse(sydneyDate(world.time)) / MS_PER_DAY;
  // So the next one isn't just the next in the list. If 7 fits into the length it would keep landing on the same few, and then 11 doesn't.
  const step = left.length % 7 === 0 ? 11 : 7;
  return left[(day * step + researchToday(world)) % left.length] ?? null;
}

/** Why he can't look anything up now, whatever the topic; null if he can. */
export function whyNotResearch(world: WorldState): string | null {
  const { online, reading } = world.interests;
  const { perDay } = DIALS.interests;
  if (!online) return "The internet isn't working right now.";
  if (reading !== null) return "He's still making up his mind about the last thing he looked up.";
  if (researchToday(world) >= perDay) return `He's looked up ${perDay} things today: that's enough for one day.`;
  return null;
}

/** He sits down to look something up. start-action.ts has checked that he can. */
export function startReading(world: WorldState, topic: string, about: string | undefined): Interests {
  const known = findTopic(world, topic);
  const exact = about?.trim();
  const reading: Reading = { topic: known?.name ?? topic.trim().replace(/\s+/g, " "), about: exact ? exact : null, startedAt: world.time, findings: null };
  return { ...world.interests, reading, today: { date: sydneyDate(world.time), count: researchToday(world) + 1 } };
}

/** What he has looked up and can make up his mind about now; null if there's nothing. If the answer comes late, that waits until he has nothing else on: he can't tell Kimi about it in his sleep or from work. */
export const toRate = ({ interests: { reading }, mando }: WorldState): Reading | null => (mando.activity === null ? reading : null);

const withInterests = (world: WorldState, change: Partial<Interests>): WorldState => ({ ...world, interests: { ...world.interests, ...change } });
const withTopic = (world: WorldState, topic: Topic, change: Partial<Interests> = {}): WorldState => {
  const { topics } = world.interests;
  const known = topics.some((other) => sameTopic(other.name, topic.name));
  return withInterests(world, { ...change, topics: known ? topics.map((other) => (sameTopic(other.name, topic.name) ? topic : other)) : [...topics, topic] });
};
const reached = (topic: Topic, milestone: Milestone): readonly Milestone[] => [...topic.milestones, milestone];

/** Whether there's a search, and any left this month. */
export const setOnline = (world: WorldState, online: boolean): WorldState => (online === world.interests.online ? world : withInterests(world, { online }));

/** The day's headlines, as plain topics. */
export const setNews = (world: WorldState, topics: readonly string[]): WorldState => withInterests(world, { news: { date: sydneyDate(world.time), topics } });

/** Today's headlines; none if they haven't been read yet. */
export const newsToday = ({ interests: { news }, time }: WorldState): readonly string[] => (news !== null && news.date === sydneyDate(time) ? news.topics : []);

/** The pages have been read for him. Kept, so it isn't searched again if he can't rate it yet. */
export function foundOut(world: WorldState, findings: Findings): WorldState {
  const { reading } = world.interests;
  if (reading === null) throw new Error("foundOut called with nothing being looked up");
  return withInterests(world, { reading: { ...reading, findings } });
}

/** There was no internet for too long, or nothing worth reading. */
export function gotNowhere(world: WorldState, why: "noInternet" | "nothingGood"): StepResult {
  const { reading } = world.interests;
  if (reading === null) throw new Error("gotNowhere called with nothing being looked up");
  return { world: withInterests(world, { reading: null }), events: [{ type: "researchFailed", at: world.time, topic: reading.topic, why }] };
}

/** What he made of something he looked up. */
export interface Verdict {
  readonly score: number;
  readonly reason: string;
  /** The interest it grew out of, or null. Only counts the first time. */
  readonly from: string | null;
}

/** He has made up his mind about what he read. Something already on his list moves halfway to the new score, and never so low that it's off the list: one dull read doesn't sink it, only time does. */
export function rateTopic(world: WorldState, { score: given, reason, from }: Verdict): StepResult {
  const { reading } = world.interests;
  if (reading?.findings == null) throw new Error("rateTopic called with nothing read");
  const { time } = world;
  const { min, max } = DIALS.interests.score;
  const { topic: name, about, findings } = reading;
  const score = clamp(given, min, max);
  const known = findTopic(world, name);
  const parent = from === null ? undefined : findTopic(world, from);
  const facts = known?.facts ?? [];
  const topic: Topic = {
    name,
    from: known === undefined ? (parent?.status === "interest" && !sameTopic(parent.name, name) ? parent.name : null) : known.from,
    // One that had faded counts as any other from here on: if he doesn't keep it, he's reminded of that next time.
    status: known === undefined || known.status === "faded" ? "meh" : known.status,
    score: known?.status === "interest" ? Math.max(DIALS.interests.fading.below, (currentScore(known, time) + score) / 2) : score,
    touchedAt: time,
    summary: findings.summary,
    facts: [...facts, ...findings.facts.filter(({ text }) => !facts.some((old) => sameTopic(old.text, text)))],
    ratings: [...(known?.ratings ?? []), { at: time, score, reason, ...(about === null ? {} : { about }) }],
    milestones: known?.milestones ?? [],
  };
  return {
    world: withTopic(world, topic, { reading: null }),
    events: [{ type: "topicRated", at: time, topic: name, ...(about === null ? {} : { about }), score, reason }],
  };
}

/** Why a topic can't go on his list, in place of `instead` if he names one; null if it can. */
export function whyNotKeep(world: WorldState, name: string, instead: string | null): string | null {
  const { most, swapDays, score: { keepFrom } } = DIALS.interests;
  const { swappedAt } = world.interests;
  const topic = findTopic(world, name);
  if (topic === undefined) return `You've never looked up ${name}.`;
  if (topic.status === "interest") return `${topic.name} is on your list already.`;
  if (topic.score < keepFrom) return `You gave ${topic.name} ${topic.score}: only a ${keepFrom} or more can go on your list.`;
  const list = interestsOf(world);
  if (instead === null) return list.length < most ? null : `You have ${most} interests, the most you can: say which one it replaces, or leave it.`;
  const old = list.find((other) => sameTopic(other.name, instead));
  if (old === undefined) return `${instead} isn't one of your interests.`;
  if (swappedAt !== null && world.time - swappedAt < swapDays * MS_PER_DAY) return `You gave one up less than ${swapDays} days ago: stick with what you have for now.`;
  if (currentScore(old, world.time) >= topic.score) return `You like ${old.name} at least as much.`;
  return null;
}

/** What he and Kimi said to each other about it. */
export interface Talk {
  readonly words: string;
  readonly kimi: string;
}
const said = ({ words, kimi }: Talk): Pick<Milestone, "words" | "kimi"> => ({ ...(words === "" ? {} : { words }), ...(kimi === "" ? {} : { kimi }) });

/** It goes on his list, in place of `instead` if he names one. whyNotKeep must have said it can. */
export function keepInterest(world: WorldState, name: string, talk: Talk, instead: string | null): StepResult {
  const reason = whyNotKeep(world, name, instead);
  const topic = findTopic(world, name);
  if (reason !== null || topic === undefined) throw new Error(`keepInterest called for something he can't keep: ${reason ?? name}`);
  const at = world.time;
  const old = instead === null ? undefined : findTopic(world, instead);
  let now = world;
  if (old !== undefined) {
    const given: Topic = { ...old, status: "dropped", score: currentScore(old, at), milestones: reached(old, { at, type: "dropped", ...said(talk), other: topic.name }) };
    now = withTopic(now, given, { swappedAt: at });
  }
  const kept: Topic = { ...topic, status: "interest", touchedAt: at, milestones: reached(topic, { at, type: "kept", ...said(talk), ...(old === undefined ? {} : { other: old.name }) }) };
  return {
    world: withTopic(now, kept),
    events: [{ type: "interestKept", at, topic: topic.name, ...talk, ...(old === undefined ? {} : { instead: old.name }) }],
  };
}

/** He wanted it, heard Kimi out, and left it after all. */
export function passOnInterest(world: WorldState, name: string, talk: Talk): StepResult {
  const topic = findTopic(world, name);
  if (topic === undefined) throw new Error(`passOnInterest called for something he never looked up: ${name}`);
  const at = world.time;
  return {
    world: withTopic(world, { ...topic, milestones: reached(topic, { at, type: "passed", ...said(talk) }) }),
    events: [{ type: "interestPassed", at, topic: topic.name, ...talk }],
  };
}

/** Takes whatever has gone cold off his list. */
export function fadeInterests(world: WorldState): StepResult {
  const at = world.time;
  const cold = interestsOf(world).filter((topic) => currentScore(topic, at) < DIALS.interests.fading.below);
  let now = world;
  for (const topic of cold) now = withTopic(now, { ...topic, status: "faded", score: currentScore(topic, at), milestones: reached(topic, { at, type: "faded" }) });
  return { world: now, events: cold.map(({ name }) => ({ type: "interestFaded", at, topic: name })) };
}

/** A video about something he looked up is out: that keeps the interest warm, and the fact is used. */
export function videoWasAbout(world: WorldState, about: VideoAbout | undefined): WorldState {
  const topic = about === undefined ? undefined : findTopic(world, about.topic);
  if (about === undefined || topic === undefined) return world;
  const at = world.time;
  const facts = topic.facts.map((fact) => (about.fact !== null && fact.usedAt === undefined && sameTopic(fact.text, about.fact) ? { ...fact, usedAt: at } : fact));
  return withTopic(world, { ...topic, score: currentScore(topic, at), touchedAt: at, facts });
}
