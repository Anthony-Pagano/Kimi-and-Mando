// In a live game, his videos between passing the check and being on Instagram
// (docs/design/instagram.md, "Uploading"). Making and uploading one takes a
// while and happens outside the simulation, so the world only holds it here
// until it hears how that went. One is told from the others by `postedAt`:
// the same draft posted again after a failure is another upload.

import type { Draft, EpochMs, LiveInstagram, PostedVideo, WorldState } from "@kimi-mando/shared";
import type { StepResult } from "../actions/finish-action";
import { sydneyDate } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { videoWasAbout } from "../interests/interests";
import { withOneMore } from "./results";
import { asPosted, backToDraft, nameOf, videosWaiting, withReturned } from "./videos";

function liveOf({ content: { live } }: WorldState): LiveInstagram {
  if (live === null) throw new Error("This is a practice game: nothing goes to Instagram");
  return live;
}

/** How many he has posted on the current Sydney day. */
const sentToday = (world: WorldState, { sent }: LiveInstagram): number => (sent.date === sydneyDate(world.time) ? sent.count : 0);

/** Why he can't post anything right now, or null. In a practice game there's never a reason. */
export function whyNotPosting(world: WorldState): string | null {
  const { live } = world.content;
  if (live === null) return null;
  if (!live.working) return "Instagram isn't working at the moment.";
  const { maxPostsPerDay } = DIALS.video;
  return sentToday(world, live) >= maxPostsPerDay ? `He has posted ${maxPostsPerDay} videos today, the most in one day.` : null;
}

/** Every video he has, with those on their way up: they may come back. */
export const videosKept = (world: WorldState): number => videosWaiting(world) + (world.content.live?.goingUp.length ?? 0);

/** The video he posted passed the check: from here it's made and uploaded, outside the simulation. */
export function sendVideo(world: WorldState): StepResult {
  const live = liveOf(world);
  const { posting } = world.content;
  if (posting === null) throw new Error("sendVideo called with nothing to post");
  const sent = { date: sydneyDate(world.time), count: sentToday(world, live) + 1 };
  return {
    world: { ...world, content: { ...world.content, posting: null, live: { ...live, goingUp: [...live.goingUp, posting], sent } } },
    events: [{ type: "videoSent", at: world.time, video: nameOf(posting) }],
  };
}

/** Takes one off the list of those going up. */
function settle(world: WorldState, postedAt: EpochMs): { video: Draft; world: WorldState } {
  const live = liveOf(world);
  const video = live.goingUp.find((v) => v.postedAt === postedAt);
  if (video === undefined) throw new Error("That video isn't on its way up");
  return { video, world: { ...world, content: { ...world.content, live: { ...live, goingUp: live.goingUp.filter((v) => v !== video) } } } };
}

/**
 * It's on Instagram. How it does is decided later (results.ts), and its 48
 * hours count from `wentUpAt`, by the real clock: after a stop the world is
 * behind, and by its own clock the video would seem to have been up for longer.
 */
export function videoIsUp(before: WorldState, postedAt: EpochMs, wentUpAt: EpochMs): StepResult {
  const { video, world } = settle(before, postedAt);
  const up: PostedVideo = { ...asPosted(video), postedAt, upAt: Math.max(world.time, wentUpAt), views: null, likes: null, result: null };
  const out = videoWasAbout({ ...world, content: { ...world.content, posted: withOneMore(world.content, up) } }, up);
  return { world: out.world, events: [{ type: "videoUp", at: world.time, video: nameOf(video) }, ...out.events] };
}

/** It couldn't be made or uploaded: he has it back as it was. */
export function sentVideoFailed(before: WorldState, postedAt: EpochMs): StepResult {
  const { video, world } = settle(before, postedAt);
  return {
    world: { ...world, content: { ...world.content, drafts: withReturned(world.content, backToDraft(video)) } },
    events: [{ type: "uploadFailed", at: world.time, video: nameOf(video) }],
  };
}

/** Whether Instagram can be posted to right now. A practice game doesn't have one. */
export function setWorking(world: WorldState, working: boolean): WorldState {
  const { live } = world.content;
  return live === null || live.working === working ? world : { ...world, content: { ...world.content, live: { ...live, working } } };
}
