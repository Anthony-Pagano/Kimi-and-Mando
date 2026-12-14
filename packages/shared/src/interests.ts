// What Mando looks up and what he makes of it (docs/design/interests.md).
// All of it stays in the saved game, for the public map that comes later.

import type { ContentOutcome, EpochMs } from "./world";

/** Something true he read, in one short sentence. */
export interface Fact {
  readonly text: string;
  /** The page it came from. Only for the author and the map: he never sees it. */
  readonly page: string;
  /** When a video of his used it. Each is used once. */
  readonly usedAt?: EpochMs;
}

/** What's left of the pages once they've been read for him: all he ever sees of them. */
export interface Findings {
  readonly summary: string;
  readonly facts: readonly Fact[];
}

/** One time he said how much he liked it. */
export interface Rating {
  readonly at: EpochMs;
  /** 0 to 10. */
  readonly score: number;
  /** His reason, in his own words. Private: Kimi never gets it. */
  readonly reason: string;
  /** What exactly he looked up that time, if not just the topic. */
  readonly about?: string;
}

/**
 * Where a topic stands:
 * - meh: he tried it and it isn't on his list;
 * - interest: one of the few on his list;
 * - faded: it was on his list, and he let it go cold;
 * - dropped: it was on his list, and he gave it up for another.
 */
export type TopicStatus = "meh" | "interest" | "faded" | "dropped";

/** Something that happened to a topic, for its story on the map. */
export interface Milestone {
  readonly at: EpochMs;
  /** passed: he could have kept it, and didn't. hobby: it became one. */
  readonly type: "kept" | "passed" | "dropped" | "faded" | "hobby" | "levelUp" | "levelDown";
  /** For levelUp and levelDown: the level he's at from then on. */
  readonly level?: number;
  /** What he said out loud about it, if anything. */
  readonly words?: string;
  /** What Kimi said to that, if anything. */
  readonly kimi?: string;
  /** The other topic, when one took the other's place. */
  readonly other?: string;
}

/** How good he is at an interest he has stuck with (docs/design/hobbies.md, "Part 2"). */
export interface Hobby {
  /** When it became a hobby. */
  readonly since: EpochMs;
  /** As of `touchedAt`. Left alone it's worth less by now: currentPoints (packages/sim). */
  readonly points: number;
  /** 1 to 5. */
  readonly level: number;
  /** When it last earned points. */
  readonly touchedAt: EpochMs;
  /** What already counted on a Sydney date, as each only counts so often in a day. */
  readonly today: { readonly date: string; readonly research: number; readonly video: number; readonly practice: number; readonly cheer: number };
}

/** A video of his about it that's up. Kept here for good, as the world only holds his last few videos. */
export interface TopicVideo {
  /** Which video it is, as for any other he posted. */
  readonly postedAt: EpochMs;
  readonly title: string;
  readonly upAt: EpochMs;
  readonly likes: number | null;
  /** How it did, once that's decided. */
  readonly result: ContentOutcome | null;
}

/** Something he has looked up at least once. */
export interface Topic {
  /** As he first wrote it. Two names that differ only in capitals or spaces are the same topic. */
  readonly name: string;
  /** The interest it grew out of, or null. */
  readonly from: string | null;
  readonly status: TopicStatus;
  /** How much he likes it, as of `touchedAt`. An interest he leaves alone is worth less by now: currentScore (packages/sim). */
  readonly score: number;
  /** When he last looked it up or did it, or a video of his about it went up. */
  readonly touchedAt: EpochMs;
  /** What he read the last time. */
  readonly summary: string;
  readonly facts: readonly Fact[];
  /** Oldest first, and so are the milestones. */
  readonly ratings: readonly Rating[];
  readonly milestones: readonly Milestone[];
  /** Oldest first; missing if there are none. */
  readonly videos?: readonly TopicVideo[];
  /** Only while it's a hobby, which is always one of his interests. */
  readonly hobby?: Hobby;
}

/** Something he's looking up, until he has rated it. */
export interface Reading {
  readonly topic: string;
  /** What exactly, or null for the topic in general. */
  readonly about: string | null;
  readonly startedAt: EpochMs;
  /** What was found, once the pages have been read for him. */
  readonly findings: Findings | null;
}

export interface Interests {
  /** Whether he can look things up at all right now: there's a search, and it has some left this month. */
  readonly online: boolean;
  /** Everything he ever looked up, oldest first. */
  readonly topics: readonly Topic[];
  readonly reading: Reading | null;
  /** How often he looked something up on a Sydney date ("2026-12-16"). */
  readonly today: { readonly date: string; readonly count: number };
  /** That day's headlines, as plain topics; null before the first. */
  readonly news: { readonly date: string; readonly topics: readonly string[] } | null;
  /** When he last gave one interest up for another; null if never. */
  readonly swappedAt: EpochMs | null;
}

/** A new game's: nothing looked up yet, and no search until the server says there is one. */
export const NO_INTERESTS: Interests = { online: false, topics: [], reading: null, today: { date: "", count: 0 }, news: null, swappedAt: null };

/** What a video of his is about, if it's about something he looked up. */
export interface VideoAbout {
  readonly topic: string;
  /** The fact it uses, or null. */
  readonly fact: string | null;
}
