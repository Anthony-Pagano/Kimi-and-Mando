// What he looked up and what he's into, in words. Mando sees his own scores and
// reasons. Kimi never does (docs/design/interests.md): the lines for her have
// only the names of things.

import type { Topic, VideoAbout, WorldState } from "@kimi-mando/shared";
import { canAskFor, currentScore, DIALS, interestsOf, itemFor, itemsHere, levelName, newsToday, randomTopic, sameTopic, waitingFor } from "@kimi-mando/sim";

/** "7", or "6.5" for one that has moved. */
export const scoreText = (score: number): string => String(Math.round(score * 10) / 10);

const named = (topic: Topic, world: WorldState): string => `${topic.name} (${scoreText(currentScore(topic, world.time))})`;

/** His interests with what he gives them now, for the prompts where he makes up his mind. */
export const interestList = (world: WorldState): string => interestsOf(world).map((topic) => `- ${named(topic, world)}`).join("\n") || "None yet.";

/** The last few he looked up and that aren't on his list, the latest last. */
const lookedUp = (world: WorldState): readonly Topic[] =>
  world.interests.topics.filter(({ status }) => status !== "interest").sort((a, b) => a.touchedAt - b.touchedAt).slice(-DIALS.interests.mehShown);

/** His hobbies with the name of his level, never the points. In the order he found them, as the line for Kimi may not say which he likes best. */
function hobbyLine({ interests }: WorldState, start: string): string[] {
  const all = interests.topics.flatMap(({ name, hobby }) => (hobby === undefined ? [] : [`${name} ("${levelName(hobby.level)}")`]));
  return all.length === 0 ? [] : [`${start}: ${all.join(", ")}.`];
}

/** What's in the flat that goes with them: anyone there can see it. */
function itemsLine(world: WorldState, start: string): string[] {
  const here = itemsHere(world);
  return here.length === 0 ? [] : [`${start}: ${here.map(({ words, hobby }) => `${words} (${hobby})`).join(", ")}.`];
}

/** What Mando has in mind about it on any turn. Ideas for something to look up are only there when he could. */
export function interestLinesForMando(world: WorldState, canLookUp: boolean): string[] {
  const mine = interestsOf(world);
  const left = lookedUp(world);
  const news = newsToday(world);
  const idea = randomTopic(world);
  const waiting = waitingFor(world);
  const missing = canAskFor(world).map(({ hobby }) => hobby).filter((hobby) => itemFor(world, hobby) === null);
  return [
    ...(mine.length === 0 ? [] : [`Your interests, and how much you like them out of 10: ${mine.map((topic) => named(topic, world)).join(", ")}.`]),
    ...hobbyLine(world, "Your hobbies, the ones you've stuck with, and how good you are"),
    ...itemsLine(world, "In the flat, for your hobbies"),
    ...(missing.length === 0 ? [] : [`You have nothing in the flat to do this with yet: ${missing.join(", ")}. With requestItem you get something made for it.`]),
    ...(waiting === null ? [] : [`You're waiting for something you asked for, for ${waiting.hobby}: ${waiting.words}.`]),
    ...(!canLookUp || left.length === 0 ? [] : [`You also looked up: ${left.map((topic) => named(topic, world)).join(", ")}.`]),
    ...(!canLookUp || news.length === 0 ? [] : [`People are talking about: ${news.join("; ")}.`]),
    ...(!canLookUp || idea === null ? [] : [`Something you've never looked into: ${idea}.`]),
  ];
}

/** What Kimi knows about it: what he looked up, which she sees, and what he's into, which he tells her. */
export function interestLinesForKimi(world: WorldState): string[] {
  const names = (topics: readonly Topic[]): string => topics.map(({ name }) => name).join(", ");
  const left = lookedUp(world);
  // In the order he found them: best liked first would give his scores away.
  const mine = world.interests.topics.filter(({ status }) => status === "interest");
  return [
    ...(mine.length === 0 ? [] : [`What he's into: ${names(mine)}.`]),
    ...hobbyLine(world, "His hobbies, the ones he has stuck with, and how good he is"),
    ...itemsLine(world, "In the flat, for his hobbies"),
    ...(left.length === 0 ? [] : [`Other things he has looked up: ${names(left)}.`]),
  ];
}

/** His interests as he sees them when he thinks of a video, and the facts he can use, in the order they're numbered. */
export interface ForVideos {
  readonly text: string;
  readonly topics: readonly string[];
  readonly facts: readonly { readonly topic: string; readonly fact: string }[];
}

/** The facts in videos he has made and that aren't up yet. They only count as used once they are, but he shouldn't put one in two videos. */
function factsWaiting({ content: { drafts, posting, live } }: WorldState): readonly string[] {
  const waiting = [...drafts, ...(posting === null ? [] : [posting]), ...(live?.goingUp ?? [])];
  return waiting.flatMap(({ about }) => about?.fact ?? []);
}

export function interestsForVideos(world: WorldState): ForVideos {
  const waiting = factsWaiting(world);
  const facts: { topic: string; fact: string }[] = [];
  const lines = interestsOf(world).flatMap(({ name, facts: known, hobby }) => {
    const unused = known.filter(({ text, usedAt }) => usedAt === undefined && !waiting.includes(text)).slice(-DIALS.interests.factsShown);
    const expert = hobby !== undefined && hobby.level >= DIALS.interests.hobbies.expertFrom;
    return [`- ${name}${hobby === undefined ? "" : `, a hobby of yours${expert ? ": you know what you're talking about by now, and you can show it" : ""}`}`, ...unused.map(({ text }) => `  - fact ${facts.push({ topic: name, fact: text })}: ${text}`)];
  });
  return { text: lines.length === 0 ? "" : ["## What you're into right now", "", ...lines].join("\n"), topics: interestsOf(world).map(({ name }) => name), facts };
}

/** What a video is about, from what he said when he had the idea. A fact says which interest it's from. Something that isn't his is left out: it's only to keep track. */
export function aboutFrom({ topics, facts }: ForVideos, interest: string | null | undefined, fact: number | null | undefined): VideoAbout | null {
  const used = fact == null ? undefined : facts[fact - 1];
  if (used !== undefined) return used;
  const topic = interest == null ? undefined : topics.find((name) => sameTopic(name, interest));
  return topic === undefined ? null : { topic, fact: null };
}
