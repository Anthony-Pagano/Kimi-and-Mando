// What's left to do once Mando has filmed or posted: he writes the video he
// filmed, and the video he posted is checked (docs/design/instagram.md). The
// world holds both until it has an answer, so while the AI is down the next tick
// tries again, for up to a day: then the video is lost, or he could never film
// or post again. Nothing is posted that wasn't checked.

import type { Draft, EpochMs } from "@kimi-mando/shared";
import { DIALS, makeDraft, publishVideo, refuseVideo, toPost, type StepResult } from "@kimi-mando/sim";
import { checkVideo } from "../content/check-video";
import { writeVideo, type VideoTools } from "../content/write-video";
import type { MandoMind } from "./mando-turn";

export interface VideoWork extends StepResult {
  /** The video that has just been posted, or null. */
  readonly posted: Draft | null;
  /** Why something couldn't be written or checked just now, or null. */
  readonly trouble: string | null;
}

const LONGEST_WAIT_MS = DIALS.video.waitsHours * 3_600_000;

/** `random` picks how a posted video does. */
export async function videoWork(world: StepResult["world"], mind: MandoMind, { client, prompts, lessons }: VideoTools, random: () => number): Promise<VideoWork> {
  let now = world;
  const events: StepResult["events"][number][] = [];
  const then = (step: StepResult): void => {
    now = step.world;
    events.push(...step.events);
  };

  const waitedTooLong = (since: EpochMs): boolean => world.time - since >= LONGEST_WAIT_MS;
  let trouble: string | null = null;

  const { footage } = world.content;
  if (footage !== null) {
    const written = await writeVideo(client, prompts, lessons, { memory: mind.memory, longTerm: mind.longTerm, kimisIdea: footage.kimisIdea });
    if (written.ok) then(makeDraft(now, written.list));
    else {
      trouble = `Couldn't write his video: ${written.reason}`;
      if (!written.unreachable || waitedTooLong(footage.filmedAt)) then(makeDraft(now, null));
    }
  }

  let posted: Draft | null = null;
  const video = toPost(now);
  if (video !== null) {
    const answer = await checkVideo(client, prompts.check, video.list);
    if (answer.verdict === "refused") then(refuseVideo(now, answer.reason));
    if (answer.verdict === "notChecked") {
      trouble = `Couldn't check his video: ${answer.reason}`;
      if (waitedTooLong(video.postedAt ?? world.time)) then(refuseVideo(now, "the upload failed"));
    }
    if (answer.verdict === "fine") {
      posted = video;
      then(publishVideo(now, random));
    }
  }
  return { world: now, events, posted, trouble };
}
