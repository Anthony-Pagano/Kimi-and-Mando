// The public map of his interests, made from the world when someone opens it
// (docs/design/hobbies.md, "Part 4"). It's made field by field, so nothing gets
// out that isn't named here: not the addresses of the pages he read, and
// nothing about a video that isn't up yet.

import type { InterestMap, MapHobby, MapTopic, Topic, WorldState } from "@kimi-mando/shared";
import { currentPoints, currentScore, levelName, pointsFor } from "@kimi-mando/sim";

function hobbyOf({ hobby }: Topic, now: number): MapHobby | null {
  if (hobby === undefined) return null;
  const { since, level } = hobby;
  return { since, level, levelName: levelName(level), points: Math.round(currentPoints(hobby, now)), nextAt: pointsFor(level + 1) };
}

function forMap(topic: Topic, now: number): MapTopic {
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
    items: [],
  };
}

export const interestMap = ({ interests, time }: WorldState): InterestMap => ({ at: time, topics: interests.topics.map((topic) => forMap(topic, time)) });
