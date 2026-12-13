// How a video did, in words. Both agents, their memories and the log say it the same way.

import type { ContentOutcome, EpochMs, PostedVideo } from "@kimi-mando/shared";
import { DIALS, toSydneyTime } from "@kimi-mando/sim";
import { plural } from "../perception/common";

const HOUR = 3_600_000;

/** "1 view", "1,204,551 views". */
export const viewsText = (views: number): string => (views === 1 ? "1 view" : `${views.toLocaleString("en-AU")} views`);

/** "312 views after 2 days, dead, +0 coins", and why if it paid less than it could. `whose`: "your" or "his". */
export function resultText({ views, outcome, coins, capped }: { views: number | null; outcome: ContentOutcome; coins: number; capped?: true }, whose: "your" | "his"): string {
  const seen = views === null ? "no views that anyone counted" : `${viewsText(views)} after ${plural(DIALS.video.resultHours / 24, "day")}`;
  return `${seen}, ${outcome}, ${paidText(coins, capped, whose)}`;
}

/** "+5 coins", and why if it's less than it could be. */
export const paidText = (coins: number, capped: true | undefined, whose: "your" | "his"): string =>
  `+${coins} coins${capped === undefined ? "" : ` (that's all ${whose} videos can pay this week)`}`;

/** When a video's result comes. */
const settledAt = ({ upAt }: PostedVideo): EpochMs => upAt + DIALS.video.resultHours * HOUR;

/** For a video without a result yet. */
export const notSettledText = (video: PostedVideo): string => `How it does is settled on ${toSydneyTime(settledAt(video)).label}, and only then does it pay`;
