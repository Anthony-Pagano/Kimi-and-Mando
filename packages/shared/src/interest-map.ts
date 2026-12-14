// What the public map of his interests shows (docs/design/hobbies.md, "Part 4").
// The server makes it from the saved game when a viewer opens the map. It has
// no addresses of pages, and nothing about videos that aren't up yet.

import type { Milestone, TopicStatus } from "./interests";
import type { ContentOutcome, EpochMs } from "./world";

/** How a hobby stands. */
export interface MapHobby {
  readonly since: EpochMs;
  readonly level: number;
  readonly levelName: string;
  readonly points: number;
  /** How many points the next level takes; null at the last one. */
  readonly nextAt: number | null;
}

/** A version of the hobby's item, oldest first. */
export interface MapItem {
  readonly level: number;
  readonly words: string;
  readonly placedAt: EpochMs;
}

export interface MapTopic {
  readonly name: string;
  /** The topic it grew out of, or null. It's always on the map too. */
  readonly from: string | null;
  readonly status: TopicStatus;
  /** What he gives it by now, 0 to 10. */
  readonly score: number;
  /** null if it isn't a hobby. */
  readonly hobby: MapHobby | null;
  /** Each time he looked it up, oldest first, and so is the rest. */
  readonly ratings: readonly { readonly at: EpochMs; readonly score: number; readonly reason: string; readonly about?: string }[];
  readonly milestones: readonly Milestone[];
  readonly facts: readonly string[];
  readonly videos: readonly { readonly title: string; readonly upAt: EpochMs; readonly likes: number | null; readonly result: ContentOutcome | null }[];
  readonly items: readonly MapItem[];
}

export interface InterestMap {
  /** The world's clock when it was made. */
  readonly at: EpochMs;
  readonly topics: readonly MapTopic[];
}
