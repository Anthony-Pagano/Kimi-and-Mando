// What's left to do once Mando has filmed, edited or posted: he writes the video
// he filmed, changes or bins the draft he had open, and the video he posted is
// checked (docs/design/instagram.md). The world holds each until it has an
// answer, so while the AI is down the next tick tries again, for up to a day.
// Then he's let go, or he could never film, edit or post again: the footage is
// lost, and a draft stays as it was. Nothing is posted that wasn't checked.

import type { Draft, EpochMs } from "@kimi-mando/shared";
import { DIALS, finishEdit, makeDraft, publishVideo, refuseVideo, toEdit, toPost, uploadFailed, type StepResult } from "@kimi-mando/sim";
import { checkVideo } from "../content/check-video";
import { editVideo } from "../content/edit-video";
import { writeVideo, type VideoTools } from "../content/write-video";
import type { MandoMind } from "./mando-turn";

export interface VideoWork extends StepResult {
  /** The video that has just been posted, or null. */
  readonly posted: Draft | null;
  /** What couldn't be written, edited or checked just now. */
  readonly troubles: readonly VideoTrouble[];
}

export interface VideoTrouble {
  readonly reason: string;
  /** The AI gave no answer at all, so the same call comes again at the next tick. */
  readonly unreachable: boolean;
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
  const troubles: VideoTrouble[] = [];

  const { footage } = world.content;
  if (footage !== null) {
    const written = await writeVideo(client, prompts, lessons, { memory: mind.memory, longTerm: mind.longTerm, kimisIdea: footage.kimisIdea });
    if (written.ok) then(makeDraft(now, written.list));
    else {
      troubles.push({ reason: `Couldn't write his video: ${written.reason}`, unreachable: written.unreachable });
      if (!written.unreachable || waitedTooLong(footage.filmedAt)) then(makeDraft(now, null));
    }
  }

  const open = toEdit(now);
  if (open !== null) {
    const edited = await editVideo(client, prompts.edit, { list: open.list, refused: open.refused ?? null }, mind);
    if (edited.ok) then(finishEdit(now, edited.response));
    else {
      troubles.push({ reason: `Couldn't edit his video: ${edited.reason}`, unreachable: edited.unreachable });
      if (!edited.unreachable || waitedTooLong(world.content.editing?.since ?? world.time)) then(finishEdit(now, { decision: "keep" }));
    }
  }

  let posted: Draft | null = null;
  const video = toPost(now);
  if (video !== null) {
    const answer = await checkVideo(client, prompts.check, video.list);
    if (answer.verdict === "refused") then(refuseVideo(now, answer.reason));
    if (answer.verdict === "notChecked") {
      troubles.push({ reason: `Couldn't check his video: ${answer.reason}`, unreachable: true });
      if (waitedTooLong(video.postedAt ?? world.time)) then(uploadFailed(now));
    }
    if (answer.verdict === "fine") {
      posted = video;
      then(publishVideo(now, random));
    }
  }
  return { world: now, events, posted, troubles };
}
