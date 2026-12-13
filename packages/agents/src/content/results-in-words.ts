// How a video did, in words. Both agents, their memories and the log say it the same way.

import type { ContentOutcome, EpochMs, PostedVideo } from "@kimi-mando/shared";
import { DIALS, outcomeFor, toSydneyTime } from "@kimi-mando/sim";
import { plural } from "../perception/common";

const HOUR = 3_600_000;

/** "1 view", "1,204,551 views". */
export const viewsText = (views: number): string => (views === 1 ? "1 view" : `${views.toLocaleString("en-AU")} views`);

/** "312 views, dead, +0 coins", and why if it paid less than it could. `whose`: "your" or "his". */
export function resultText({ views, outcome, coins, capped }: { views: number | null; outcome: ContentOutcome; coins: number; capped?: true }, whose: "your" | "his"): string {
  const seen = views === null ? "no views that anyone counted" : viewsText(views);
  return `${seen}, ${outcome}, ${paidText(coins, capped, whose)}`;
}

/** "+5 coins", and why if it's less than it could be. */
export const paidText = (coins: number, capped: true | undefined, whose: "your" | "his"): string =>
  `+${coins} coins${capped === undefined ? "" : ` (that's all ${whose} videos can pay this week)`}`;

/**
 * "312 views, 4 likes: dead", or only the result where there are no numbers.
 * The views can go on growing after it's settled, so if they no longer fit the
 * result it says that too.
 */
export function howItDid({ views, likes, result }: PostedVideo): string {
  if (result === null) return "too early to say";
  if (views === null) return result;
  const numbers = [viewsText(views), ...(likes === null ? [] : [plural(likes, "like")])].join(", ");
  return outcomeFor(views) === result ? `${numbers}: ${result}` : `${result} when it was settled, though by now it has ${numbers}`;
}

/** When a video's result comes, if its numbers are in by then. */
const settledAt = ({ upAt }: PostedVideo): EpochMs => upAt + DIALS.video.resultHours * HOUR;

/** For a video without a result yet, at this time. */
export const notSettledText = (video: PostedVideo, now: EpochMs): string =>
  settledAt(video) > now
    ? `How it does is settled on ${toSydneyTime(settledAt(video)).label}, and only then does it pay`
    : "How it does isn't settled yet: Instagram's numbers for it are late, and only once they're in does it pay";
