// Made-up topics for the tests of the map.

import type { InterestMap, MapTopic } from "@kimi-mando/shared";

/** Wed 9 Dec 2026, 14:05 in Sydney. */
export const NOW = Date.parse("2026-12-09T03:05:00Z");
export const DAY = 24 * 60 * 60 * 1000;

/** A topic he looked up once, `days` ago, with anything else it should have. */
export function topic(name: string, more: Partial<MapTopic> = {}, days = 3): MapTopic {
  return { name, from: null, status: "meh", score: 4, hobby: null, ratings: [{ at: NOW - days * DAY, score: 4, reason: "It's fine." }], milestones: [], facts: [], videos: [], items: [], ...more };
}

export const mapOf = (...topics: readonly MapTopic[]): InterestMap => ({ at: NOW, topics });

/** So many topics, every third of them grown out of an earlier one. */
export function manyTopics(count: number): readonly MapTopic[] {
  return Array.from({ length: count }, (_, index) => topic(`topic ${index}`, { from: index % 3 === 0 ? null : `topic ${Math.floor(index / 2)}` }));
}
