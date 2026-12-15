// Mando's videos, from footage to posted (docs/design/instagram.md):
//   1. he films: when he's done, the world holds the footage;
//   2. he writes it (an AI call, outside the simulation): makeDraft;
//   3. he posts one: when he's done, the world holds it as `posting`;
//   4. it's checked (outside too): publishVideo, refuseVideo or uploadFailed.
//      In a live game it's sent to Instagram instead (going-up.ts).
// In between he can edit a draft: when he's done, finishEdit settles what he
// did with it (an AI call too). Footage, posting and editing wait in the world
// until the outside part answers, so a restart or an AI that's down loses nothing.

import type { ContentStats, Draft, PostedVideo, ShotList, VideoAbout, VideoEdit, VideoName, WorldState } from "@kimi-mando/shared";
import type { StepResult } from "../actions/finish-action";
import { videoTurnedOut } from "../interests/hobbies";
import { videoWasAbout } from "../interests/interests";
import { mentions } from "../interests/topics";
import { payFor, withOneMore } from "./results";
import { rollPayout } from "./roll-payout";

export const nameOf = ({ filmedAt, list }: Draft): VideoName => ({ filmedAt, title: list.title });

/** Every video he has that isn't up yet: footage, drafts and the one he's posting. */
export const videosWaiting = ({ content }: WorldState): number =>
  content.drafts.length + (content.footage === null ? 0 : 1) + (content.posting === null ? 0 : 1);

/** What code knows about a video besides its shot list. */
export interface AboutVideo {
  /** What it's about, in his words. */
  readonly idea?: string | undefined;
  /** The one it's too much like, or null. Missing if it wasn't compared. */
  readonly tooMuchLike?: VideoName | null | undefined;
  /** The thing he looked up that it's about, if any. */
  readonly about?: VideoAbout | undefined;
}

/** Only what there is to say, so a draft never holds an empty warning. */
const kept = ({ idea, tooMuchLike, about }: AboutVideo): Pick<Draft, "idea" | "tooMuchLike" | "about"> => ({
  ...(idea ? { idea } : {}),
  ...(tooMuchLike ? { tooMuchLike } : {}),
  ...(about ? { about } : {}),
});

/** Turns the footage into a draft, or (null: he couldn't make anything of it) into nothing. */
export function makeDraft(world: WorldState, list: ShotList | null, about: AboutVideo = {}): StepResult {
  const { footage, drafts } = world.content;
  if (footage === null) throw new Error("makeDraft called with no footage");
  const content = { ...world.content, footage: null };
  if (list === null) return { world: { ...world, content }, events: [{ type: "filmingFailed", at: world.time }] };
  const draft: Draft = { filmedAt: footage.filmedAt, mess: footage.mess, fromKimisIdea: footage.kimisIdea !== null, ...kept(about), list };
  return {
    world: { ...world, content: { ...content, drafts: [...drafts, draft] } },
    events: [{ type: "videoFilmed", at: world.time, video: nameOf(draft) }],
  };
}

/** The video he has finished posting, which now has to be checked; null if there's none. */
export function toPost({ content, mando }: WorldState): Draft | null {
  return mando.activity?.action === "postContent" ? null : content.posting;
}

/** What's kept of a draft once people can see it. */
export const asPosted = ({ filmedAt, idea, about, list }: Draft): Pick<Draft, "filmedAt" | "idea" | "about" | "list"> => ({ filmedAt, ...kept({ idea, about }), list });

/** It's up, in a practice game: the dice say how it does, and he gets the coins and followers at once. */
export function publishVideo(world: WorldState, random: () => number): StepResult {
  const { posting } = world.content;
  if (posting === null) throw new Error("publishVideo called with nothing to post");
  const { outcome, followers } = rollPayout(random, posting.fromKimisIdea);
  const { world: paid, coins, capped, events } = payFor(world, outcome);
  const { postedAt = world.time } = posting;
  const video: PostedVideo = { ...asPosted(posting), postedAt, upAt: world.time, views: null, likes: null, result: outcome };
  const posted = withOneMore(paid.content, video);
  const out = videoWasAbout({ ...paid, content: { ...paid.content, posting: null, posted, followers: paid.content.followers + followers } }, video);
  const learned = videoTurnedOut(out.world, video, outcome);
  return {
    world: learned.world,
    events: [{ type: "contentPosted", at: world.time, video: nameOf(posting), outcome, coins, ...capped, followers }, ...events, ...out.events, ...learned.events],
  };
}

/** His drafts with the one he was posting back in its old place: oldest first. */
export const withReturned = ({ drafts }: ContentStats, returned: Draft): readonly Draft[] => [...drafts, returned].sort((a, b) => a.filmedAt - b.filmedAt);

/** A video he posted, as a draft again. */
export function backToDraft({ postedAt: _, ...draft }: Draft): Draft {
  return draft;
}

/** The video he was posting, as a draft again. */
function takeBack({ content: { posting } }: WorldState): Draft {
  if (posting === null) throw new Error("There's no video being posted to take back");
  return backToDraft(posting);
}

/** Instagram wouldn't take it: he has it back, and can't post it again until he has changed it. */
export function refuseVideo(world: WorldState, reason: string): StepResult {
  const draft = takeBack(world);
  return {
    world: { ...world, content: { ...world.content, posting: null, drafts: withReturned(world.content, { ...draft, refused: reason }) } },
    events: [{ type: "videoRefused", at: world.time, video: nameOf(draft), reason }],
  };
}

/** It couldn't go up, and that wasn't the video's fault: he has it back as it was. */
export function uploadFailed(world: WorldState): StepResult {
  const draft = takeBack(world);
  return {
    world: { ...world, content: { ...world.content, posting: null, drafts: withReturned(world.content, draft) } },
    events: [{ type: "uploadFailed", at: world.time, video: nameOf(draft) }],
  };
}

/** Everything he wrote for a video, as one text. */
const wordsOf = ({ title, caption, shots }: ShotList, idea: string | null | undefined): string =>
  [idea ?? "", title, caption, ...shots.flatMap(({ line, onScreen }) => [line, onScreen])].join(" ");

/** The draft he has finished editing, when what he did with it isn't settled yet; null if there's none. */
export function toEdit({ content: { drafts, editing }, mando }: WorldState): Draft | null {
  if (editing === null || mando.activity?.action === "editVideo") return null;
  return drafts.find(({ filmedAt }) => filmedAt === editing.filmedAt) ?? null;
}

/**
 * Settles what he did with the draft he had open. `tooMuchLike` is for a changed
 * one: the video it's too much like now, or null. Without it, it wasn't
 * compared, so every warning stays as it was.
 */
export function finishEdit(world: WorldState, edit: VideoEdit, tooMuchLike?: VideoName | null): StepResult {
  const { drafts, editing } = world.content;
  const draft = drafts.find(({ filmedAt }) => filmedAt === editing?.filmedAt);
  if (draft === undefined) throw new Error("finishEdit called with no draft open");
  const done = (left: readonly Draft[], event: StepResult["events"][number]): StepResult => ({
    world: { ...world, content: { ...world.content, editing: null, drafts: left } },
    events: [event],
  });

  /** The others, without a warning about this one: it's gone, or another video now. (If it's still too much alike, it has the warning itself.) */
  const unwarned = (all: readonly Draft[]): readonly Draft[] =>
    all.map((other) => {
      const { tooMuchLike: about, ...rest } = other;
      return about?.filmedAt === draft.filmedAt ? rest : other;
    });
  if (edit.decision === "bin") return done(unwarned(drafts.filter((d) => d !== draft)), { type: "videoBinned", at: world.time, video: nameOf(draft) });
  const put = (looked: Draft): readonly Draft[] => drafts.map((d) => (d === draft ? { ...looked, lookedOver: true } : d));
  // The same list again is no change, so it can't get a refused video past Instagram.
  if (edit.decision !== "change" || JSON.stringify(edit.list) === JSON.stringify(draft.list)) {
    return done(put(draft), { type: "videoLeftAlone", at: world.time, video: nameOf(draft) });
  }
  // Changed to get past Instagram, it can turn into a video about something
  // else: then it's no longer about what he looked up (docs/design/hobbies.md).
  const { refused, tooMuchLike: before, about, ...rest } = draft;
  const stillAbout = about !== undefined && (refused === undefined || mentions(wordsOf(edit.list, edit.idea), about.topic));
  const changed: Draft = { ...rest, ...(stillAbout ? { about } : {}), ...kept({ idea: edit.idea, tooMuchLike: tooMuchLike === undefined ? before : tooMuchLike }), list: edit.list };
  return done(tooMuchLike === undefined ? put(changed) : unwarned(put(changed)), { type: "videoEdited", at: world.time, video: nameOf(changed), was: draft.list.title });
}
