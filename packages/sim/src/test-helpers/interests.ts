// Things he has looked up, for the tests, with only what a test cares about filled in.

import type { Findings, Interests, Topic, WorldState } from "@kimi-mando/shared";
import { createWorld } from "../world/create-world";

/** Wednesday 16 December 2026, 07:00 in Sydney. */
export const MORNING = Date.parse("2026-12-15T20:00:00Z");
export const DAY_MS = 24 * 60 * 60 * 1000;

export const FOUND: Findings = { summary: "Bees dance to say where the flowers are.", facts: [{ text: "A bee visits about 5,000 flowers a day.", page: "https://example.org/bees" }] };

/** A topic he gave a 4 and didn't keep, unless told otherwise. */
export const aTopic = (name: string, change: Partial<Topic> = {}): Topic => (
  { name, from: null, status: "meh", score: 4, touchedAt: MORNING, summary: FOUND.summary, facts: FOUND.facts, ratings: [{ at: MORNING, score: 4, reason: "Too many bees." }], milestones: [], ...change }
);
export const anInterest = (name: string, score = 8, change: Partial<Topic> = {}): Topic => aTopic(name, { status: "interest", score, ...change });

/** A world with a search, at `MORNING`, and these topics. */
export function online(change: Partial<Interests> = {}, time = MORNING): WorldState {
  const world = createWorld(time);
  return { ...world, interests: { ...world.interests, online: true, ...change } };
}
