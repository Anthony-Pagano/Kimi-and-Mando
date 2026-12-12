// What's left to do once Mando has filmed or posted: he writes the video he
// filmed, and the video he posted is checked (docs/design/instagram.md). The
// world holds both until it has an answer, so with the AI down nothing is lost:
// the next tick tries again. Nothing is posted that wasn't checked.

import type { Draft } from "@kimi-mando/shared";
import { makeDraft, publishVideo, refuseVideo, toPost, type StepResult } from "@kimi-mando/sim";
import { checkVideo } from "../content/check-video";
import { writeVideo, type VideoTools } from "../content/write-video";
import type { MandoMind } from "./mando-turn";

export interface VideoWork extends StepResult {
  /** The video that has just been posted, or null. */
  readonly posted: Draft | null;
}

/** `random` picks how a posted video does. */
export async function videoWork(world: StepResult["world"], mind: MandoMind, { client, prompts, lessons }: VideoTools, random: () => number): Promise<VideoWork> {
  let now = world;
  const events: StepResult["events"][number][] = [];
  const then = (step: StepResult): void => {
    now = step.world;
    events.push(...step.events);
  };

  const { footage } = world.content;
  if (footage !== null) {
    const written = await writeVideo(client, prompts, lessons, { memory: mind.memory, longTerm: mind.longTerm, kimisIdea: footage.kimisIdea });
    if (written.ok) then(makeDraft(now, written.list));
    else if (!written.unreachable) then(makeDraft(now, null));
  }

  let posted: Draft | null = null;
  const video = toPost(now);
  if (video !== null) {
    const answer = await checkVideo(client, prompts.check, video.list);
    if (answer.verdict === "refused") then(refuseVideo(now, answer.reason));
    if (answer.verdict === "fine") {
      posted = video;
      then(publishVideo(now, random));
    }
  }
  return { world: now, events, posted };
}
