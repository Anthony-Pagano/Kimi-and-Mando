// How his videos did (docs/design/instagram.md, "Real numbers in his world").
// In a live game the real views decide, once for each video, two days after it
// went up. In a practice game the dice do, at once (videos.ts). What a result
// is worth is the same for both, and so is the most his videos can pay in a week.

import { CONTENT_OUTCOMES, type ContentOutcome, type ContentStats, type EpochMs, type PostedVideo, type WorldEvent, type WorldState } from "@kimi-mando/shared";
import type { StepResult } from "../actions/finish-action";
import { DIALS } from "../config/dials";
import { videoTurnedOut } from "../interests/hobbies";
import { clamp } from "../util/clamp";

const HOUR = 3_600_000;
const { resultHours, noNumbersDays } = DIALS.video;

/** A video's numbers, as Instagram gave them. */
export interface Numbers {
  /** Null if Instagram answered, but has none for it. */
  readonly views: number | null;
  readonly likes: number | null;
  /** When they were asked for, by the real clock. */
  readonly at: EpochMs;
}

/** The result for a number of views: the best one it reaches. */
export const outcomeFor = (views: number): ContentOutcome => CONTENT_OUTCOMES.findLast((outcome) => views >= DIALS.contentPayouts[outcome].viewsFrom) ?? "dead";

/** The videos that are up with one more: his last few, and every one still without a result. */
export function withOneMore({ posted }: ContentStats, video: PostedVideo): readonly PostedVideo[] {
  const all = [...posted, video];
  return all.filter(({ result }, i) => result === null || i >= all.length - DIALS.video.postedKept);
}

export interface Payment {
  readonly world: WorldState;
  readonly coins: number;
  /** For the event: there only if the week's most cut it short. */
  readonly capped: { readonly capped?: true };
  /** The line about dead videos in a row, if it's time for it. */
  readonly events: readonly WorldEvent[];
}

/** What a result does to him: coins, up to the week's most, his belief that it'll all work out, and the count of dead ones in a row. */
export function payFor(world: WorldState, outcome: ContentOutcome): Payment {
  const { content, mando } = world;
  const full = DIALS.contentPayouts[outcome].coins;
  const coins = Math.min(full, DIALS.video.weeklyCoins - content.earnedThisWeek);
  const { change, min, max } = DIALS.belief;
  const deadInARow = outcome === "dead" ? content.deadInARow + 1 : 0;
  return {
    world: {
      ...world,
      coins: world.coins + coins,
      mando: { ...mando, belief: clamp(mando.belief + change.video[outcome], min, max) },
      content: { ...content, earnedThisWeek: content.earnedThisWeek + coins, deadInARow },
    },
    coins,
    capped: coins < full ? { capped: true } : {},
    events: deadInARow === DIALS.video.deadInARow ? [{ type: "videosAllDied", at: world.time, count: deadInARow }] : [],
  };
}

/**
 * The latest numbers for a video that's up, and its result if it's time. Both
 * the world's clock and the real one must be far enough on: after a stop the
 * world is behind, and numbers read earlier would be too low.
 */
export function takeNumbers(before: WorldState, postedAt: EpochMs, numbers: Numbers): StepResult {
  const old = before.content.posted.find((video) => video.postedAt === postedAt);
  if (old === undefined || before.content.live === null) return { world: before, events: [] };
  // None now, though there were some: those still count for something.
  const video = numbers.views === null ? old : { ...old, views: numbers.views, likes: numbers.likes };
  const put = (world: WorldState, changed: PostedVideo): WorldState => ({
    ...world,
    content: { ...world.content, posted: world.content.posted.map((v) => (v.postedAt === postedAt ? changed : v)) },
  });

  const hoursUp = (Math.min(before.time, numbers.at) - video.upAt) / HOUR;
  const decided = hoursUp >= (numbers.views === null ? noNumbersDays * 24 : resultHours);
  if (video.result !== null || !decided) return { world: put(before, video), events: [] };

  const { views, likes, filmedAt, list } = video;
  const result = outcomeFor(views ?? 0);
  const { world, coins, capped, events } = payFor(before, result);
  const learned = videoTurnedOut(world, video, result);
  return {
    world: put(learned.world, { ...video, result, settledAt: before.time }),
    events: [{ type: "videoResult", at: before.time, video: { filmedAt, title: list.title }, outcome: result, coins, ...capped, views, likes }, ...events, ...learned.events],
  };
}

/** The account's real follower count. A practice game's isn't touched. */
export function setFollowers(world: WorldState, followers: number): WorldState {
  const { content } = world;
  return content.live === null || content.followers === followers ? world : { ...world, content: { ...content, followers } };
}

/** The next video whose result he hasn't thought over, or null. Never in a practice game: the dice have nothing to teach him. */
export const toNote = ({ content: { live, posted } }: WorldState): PostedVideo | null =>
  live === null ? null : (posted.find(({ result, noted: done }) => result !== null && done !== true) ?? null);

/** He has thought it over. */
export const noted = (world: WorldState, postedAt: EpochMs): WorldState => ({
  ...world,
  content: { ...world.content, posted: world.content.posted.map((video) => (video.postedAt === postedAt ? { ...video, noted: true } : video)) },
});
