// The public map of his interests, made from the world when someone opens it
// (docs/design/hobbies.md, "Part 4"). It's made field by field, so nothing gets
// out that isn't named here (his ratings and milestones go out whole: whatever is
// added to those is public): not the addresses of the pages he read, and
// nothing about a video that isn't up yet.

import type { HobbyItem, InterestMap, MapHobby, MapItem, MapTopic, Topic, WorldState } from "@kimi-mando/shared";
import { currentPoints, currentScore, levelName, pointsFor, sameTopic } from "@kimi-mando/sim";

function hobbyOf({ hobby }: Topic, now: number): MapHobby | null {
  if (hobby === undefined) return null;
  const { since, level } = hobby;
  return { since, level, levelName: levelName(level), points: Math.floor(currentPoints(hobby, now)), nextAt: pointsFor(level + 1) };
}

/** The things he had for this hobby: the ones that made it to the flat, also if they're gone from it by now. */
const itemsFor = (hobby: string, items: readonly HobbyItem[]): MapItem[] =>
  items.flatMap((item) => (item.hereAt === undefined || !sameTopic(item.hobby, hobby) ? [] : [{ level: item.level, words: item.words, placedAt: item.hereAt }]));

function forMap(topic: Topic, now: number, items: readonly HobbyItem[]): MapTopic {
  const { name, from, status, ratings, milestones, facts, videos = [] } = topic;
  return {
    name,
    from,
    status,
    score: Math.round(currentScore(topic, now) * 10) / 10,
    hobby: hobbyOf(topic, now),
    ratings,
    milestones,
    facts: facts.map(({ text }) => text),
    videos: videos.map(({ title, upAt, likes, result }) => ({ title, upAt, likes, result })),
    items: itemsFor(name, items),
  };
}

export const interestMap = ({ interests, time, workshop }: WorldState): InterestMap => ({ at: time, topics: interests.topics.map((topic) => forMap(topic, time, workshop?.items ?? [])) });
