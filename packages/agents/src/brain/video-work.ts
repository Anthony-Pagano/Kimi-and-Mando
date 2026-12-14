// What's left to do once Mando has filmed, edited or posted: he writes the video
// he filmed, changes or bins the draft he had open, thinks over how one did, and
// the video he posted is checked (docs/design/instagram.md). The world holds each until it has an
// answer, so while the AI is down the next tick tries again, for up to a day.
// Then he's let go, or he could never film, edit or post again: the footage is
// lost, and a draft stays as it was. Nothing is posted that wasn't checked.
//
// In a live game a checked video is sent to Instagram instead of getting the
// dice. That's done elsewhere (packages/server); here the world only asks, at
// every tick, how each one is going.

import type { Draft, EpochMs, PostedVideo } from "@kimi-mando/shared";
import {
  DIALS,
  finishEdit,
  makeDraft,
  noted,
  publishVideo,
  refuseVideo,
  sendVideo,
  sentVideoFailed,
  setFollowers,
  setWorking,
  takeNumbers,
  toEdit,
  toNote,
  toPost,
  uploadFailed,
  videoIsUp,
  type Numbers,
  type StepResult,
} from "@kimi-mando/sim";
import { checkVideo } from "../content/check-video";
import { editVideo } from "../content/edit-video";
import { pastVideos, type VideoNote } from "../content/past-videos";
import { writeNote } from "../content/video-note";
import { writeVideo, type Memories, type VideoTools } from "../content/write-video";
import { interestsForVideos } from "../perception/interests-in-words";
import { everyVideo, inShort, tooMuchLike } from "../originality/alike";
import type { MandoMind } from "./mando-turn";

export interface VideoWork extends StepResult {
  /** The video that has just been posted, or null. */
  readonly posted: Draft | null;
  /** What he has just written down about how a video did, or null. */
  readonly note: VideoNote | null;
  /** What couldn't be written, edited, thought over or checked just now. */
  readonly troubles: readonly VideoTrouble[];
}

export interface VideoTrouble {
  readonly reason: string;
  /** The AI gave no answer at all, so the same call comes again at the next tick. */
  readonly unreachable: boolean;
}

/** What a live game asks about Instagram. All of them answer at once, from what's already known. */
export interface Instagram {
  /** Whether he can post right now, with the world at this time. */
  working(worldTime: EpochMs): boolean;
  /** What became of a video he sent: null while it's on its way. The answer stays the same once there is one. */
  outcome(video: Draft): "up" | "failed" | null;
  /** When a video went up, by the real clock; null if it isn't up. */
  wentUpAt(video: Draft): EpochMs | null;
  /** How many follow the account, or null if that isn't known yet. */
  followers(): number | null;
  /** The latest numbers of a video that's up, or null if they couldn't be read. */
  numbers(video: Pick<PostedVideo, "postedAt">): Numbers | null;
}

const LONGEST_WAIT_MS = DIALS.video.waitsHours * 3_600_000;

/** What's new from Instagram: whether it's working, which videos are up or came back, his followers, and how his videos are doing. */
function newsFromInstagram(world: StepResult["world"], instagram: Instagram | undefined): StepResult {
  const { live } = world.content;
  if (live === null) return { world, events: [] };
  let now = setWorking(world, instagram?.working(world.time) ?? false);
  now = setFollowers(now, instagram?.followers() ?? now.content.followers);
  const events: StepResult["events"][number][] = [];
  for (const video of live.goingUp) {
    const outcome = instagram?.outcome(video) ?? null;
    if (outcome === null || video.postedAt === undefined) continue;
    const step = outcome === "up" ? videoIsUp(now, video.postedAt, instagram?.wentUpAt(video) ?? now.time) : sentVideoFailed(now, video.postedAt);
    now = step.world;
    events.push(...step.events);
  }
  for (const { postedAt } of world.content.posted) {
    const numbers = instagram?.numbers({ postedAt }) ?? null;
    if (numbers === null) continue;
    const step = takeNumbers(now, postedAt, numbers);
    now = step.world;
    events.push(...step.events);
  }
  return { world: now, events };
}

/** `random` picks how a posted video does. Only a live game uses `instagram`. */
export async function videoWork(world: StepResult["world"], mind: MandoMind, { client, prompts, lessons, originality }: VideoTools, random: () => number, instagram?: Instagram): Promise<VideoWork> {
  const news = newsFromInstagram(world, instagram);
  let now = news.world;
  const events = [...news.events];
  const then = (step: StepResult): void => {
    now = step.world;
    events.push(...step.events);
  };

  let note: VideoNote | null = null;
  /** What he has to go on right now. */
  const remembered = (): Memories => ({ memory: mind.memory, longTerm: mind.longTerm, pastVideos: pastVideos(now, note === null ? mind.videoNotes : [...mind.videoNotes, note]) });
  const waitedTooLong = (since: EpochMs): boolean => world.time - since >= LONGEST_WAIT_MS;
  const troubles: VideoTrouble[] = [];

  /** The video of his that this one is too much like: null if there's none, undefined if it can't be compared. */
  const compare = (video: Pick<Draft, "filmedAt" | "idea" | "list">) => tooMuchLike(originality, inShort(video), everyVideo(now, mind.videosMade));

  const result = toNote(now);
  // How a video did is something to think over when he has a moment.
  if (result !== null && now.mando.activity === null) {
    const { postedAt, settledAt = now.time } = result;
    const answer = await writeNote(client, prompts.note, result, remembered());
    if (answer.ok && answer.response !== "") note = { postedAt, text: answer.response };
    if (!answer.ok) troubles.push({ reason: `Couldn't write his note: ${answer.reason}`, unreachable: answer.unreachable });
    if (answer.ok || !answer.unreachable || waitedTooLong(settledAt)) now = noted(now, postedAt);
  }

  const { footage } = world.content;
  if (footage !== null) {
    const written = await writeVideo(client, prompts, lessons, { ...remembered(), kimisIdea: footage.kimisIdea, interests: interestsForVideos(now) }, (video) => compare({ ...video, filmedAt: footage.filmedAt }));
    if (written.ok) then(makeDraft(now, written.list, written));
    else {
      troubles.push({ reason: `Couldn't write his video: ${written.reason}`, unreachable: written.unreachable });
      if (!written.unreachable || waitedTooLong(footage.filmedAt)) then(makeDraft(now, null));
    }
  }

  const open = toEdit(now);
  if (open !== null) {
    const edited = await editVideo(client, prompts.edit, { list: open.list, refused: open.refused ?? null, tooMuchLike: open.tooMuchLike?.title ?? null }, remembered());
    if (edited.ok) {
      const edit = edited.response;
      const alike = edit.decision === "change" ? compare({ ...open, ...edit }) : undefined;
      then(finishEdit(now, edit, alike && { filmedAt: alike.filmedAt, title: alike.title }));
    }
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
      then(now.content.live === null ? publishVideo(now, random) : sendVideo(now));
    }
  }
  return { world: now, events, posted, note, troubles };
}
