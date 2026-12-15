// The basics of what he looked up, for the rules about interests (interests.ts)
// and about hobbies (hobbies.ts): finding a topic, what he gives it by now, and
// putting a changed one back.

import type { EpochMs, Interests, Milestone, Topic, WorldState } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** "  Rock   Climbing" and "rock climbing" are the same topic. */
const plain = (name: string): string => name.trim().replace(/\s+/g, " ").toLowerCase();
export const sameTopic = (one: string, other: string): boolean => plain(one) === plain(other);

/** Letters and digits only: "#LockPicking" and "lock picking" are both "lockpicking". */
const squashed = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Whether something he wrote names the topic, written any way. */
export const mentions = (text: string, topic: string): boolean => squashed(topic) !== "" && squashed(text).includes(squashed(topic));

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

export const withInterests = (world: WorldState, change: Partial<Interests>): WorldState => ({ ...world, interests: { ...world.interests, ...change } });

/** With this topic in place of the one with the same name, or added if there's none. */
export const withTopic = (world: WorldState, topic: Topic, change: Partial<Interests> = {}): WorldState => {
  const { topics } = world.interests;
  const known = topics.some((other) => sameTopic(other.name, topic.name));
  return withInterests(world, { ...change, topics: known ? topics.map((other) => (sameTopic(other.name, topic.name) ? topic : other)) : [...topics, topic] });
};

export const reached = (topic: Topic, milestone: Milestone): readonly Milestone[] => [...topic.milestones, milestone];
