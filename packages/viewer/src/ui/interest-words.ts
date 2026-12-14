// Plain words for the map of his interests: how he stands with a topic, what
// happened to it, and its dates and numbers. Pure functions, like describe.ts.

import type { EpochMs, MapHobby, MapTopic, Milestone, TopicStatus } from "@kimi-mando/shared";
import { actionWords, count } from "./describe";

/** How he stands with a topic: its status, or that it's a hobby by now. The best first. */
export const STANDINGS = ["hobby", "interest", "faded", "dropped", "meh"] as const satisfies readonly (TopicStatus | "hobby")[];
export type Standing = (typeof STANDINGS)[number];

export const standingOf = ({ hobby, status }: MapTopic): Standing => (hobby ? "hobby" : status);

/** Each as a word, and what it means. */
export const STANDING_WORDS: Readonly<Record<Standing, { readonly word: string; readonly means: string }>> = {
  hobby: { word: "Hobby", means: "He has stuck with it, and gets better at it" },
  interest: { word: "Interest", means: "One of the few things he's into now" },
  faded: { word: "Faded", means: "He left it alone for too long" },
  dropped: { word: "Dropped", means: "He gave it up for something else" },
  meh: { word: "Meh", means: "He looked it up, and that was that" },
};

/** What happened to a topic, as a little sign on the chart, in the colour of how he stood with it then. */
export const MILESTONE_MARKS: Readonly<Record<Milestone["type"], { readonly sign: string; readonly standing: Standing }>> = {
  kept: { sign: "+", standing: "interest" },
  passed: { sign: "–", standing: "meh" },
  dropped: { sign: "×", standing: "dropped" },
  faded: { sign: "~", standing: "faded" },
  hobby: { sign: "★", standing: "hobby" },
  levelUp: { sign: "↑", standing: "hobby" },
  levelDown: { sign: "↓", standing: "hobby" },
};
/** For a kind newer than this page. */
const OTHER_MARK = { sign: "•", standing: "meh" } as const;
export const markOf = ({ type }: Milestone): { readonly sign: string; readonly standing: Standing } => MILESTONE_MARKS[type] ?? OTHER_MARK;

/** The same in words. */
export function milestoneWords({ type, other, level }: Milestone): string {
  switch (type) {
    case "kept":
      return `He took it up${other ? `, and gave up ${other} for it` : ""}`;
    case "passed":
      return "He could have kept it, and didn't";
    case "dropped":
      return `He gave it up${other ? ` for ${other}` : ""}`;
    case "faded":
      return "He lost interest";
    case "hobby":
      return "It became a hobby";
    case "levelUp":
      return level === undefined ? "Up a level" : `Up to level ${level}`;
    case "levelDown":
      return level === undefined ? "Back down a level" : `Back down to level ${level}`;
    default: {
      const words = actionWords(type);
      return words.charAt(0).toUpperCase() + words.slice(1);
    }
  }
}

/** One for each time zone, as making one is slow (like the clocks in describe.ts). */
const calendars = new Map<string, Intl.DateTimeFormat>();

/** A day on the apartment's calendar: "9 Dec", and "9 Dec 2025" if that isn't this year. */
export function dayWords(at: EpochMs, now: EpochMs, timeZone: string): string {
  const calendar = calendars.get(timeZone) ?? new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "short", year: "numeric" });
  calendars.set(timeZone, calendar);
  const partsOf = (time: EpochMs): Record<string, string> => Object.fromEntries(calendar.formatToParts(time).map(({ type, value }) => [type, value]));
  const { day, month, year } = partsOf(at);
  return `${day} ${month}${year === partsOf(now).year ? "" : ` ${year}`}`;
}

/** A score with at most one decimal: one that's fading goes down bit by bit. */
export const scoreWords = (score: number): string => String(Math.round(score * 10) / 10);

/** His points in a hobby, and how many the next level takes. */
export function levelWords({ points, nextAt, level }: MapHobby): string {
  // Left alone they go down bit by bit. Rounded up, they could look like enough for the next level.
  const whole = Math.floor(points);
  return nextAt === null ? `${count(whole, "point")}. There's nothing above it` : `${count(whole, "point")}, ${nextAt - whole} to level ${level + 1}`;
}

/** How a video did, as far as that's known. */
export function videoWords({ likes, result }: MapTopic["videos"][number]): string {
  return [likes === null ? "no likes counted yet" : count(likes, "like"), ...(result === null ? [] : [result])].join(" · ");
}

/** Something in a topic's story: a time he looked it up, or something that came of it. */
export type StoryPart =
  | { readonly kind: "rating"; readonly at: EpochMs; readonly rating: MapTopic["ratings"][number] }
  | { readonly kind: "milestone"; readonly at: EpochMs; readonly milestone: Milestone };

/** All of it, oldest first. (Sorting leaves those at the same moment as they are: first what he made of it, then what came of that.) */
export function storyOf({ ratings, milestones }: MapTopic): readonly StoryPart[] {
  return [
    ...ratings.map((rating) => ({ kind: "rating", at: rating.at, rating }) as const),
    ...milestones.map((milestone) => ({ kind: "milestone", at: milestone.at, milestone }) as const),
  ].sort((a, b) => a.at - b.at);
}
