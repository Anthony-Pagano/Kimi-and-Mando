// Mando's videos, from footage to posted (docs/design/instagram.md):
//   1. he films: when he's done, the world holds the footage;
//   2. he writes it (an AI call, outside the simulation): makeDraft;
//   3. he posts one: when he's done, the world holds it as `posting`;
//   4. it's checked (outside too): publishVideo, refuseVideo or uploadFailed.
//      In a live game it's sent to Instagram instead (going-up.ts).
// In between he can edit a draft: when he's done, finishEdit settles what he
// did with it (an AI call too). Footage, posting and editing wait in the world
// until the outside part answers, so a restart or an AI that's down loses nothing.

import type { ContentStats, Draft, ShotList, VideoEdit, VideoName, WorldState } from "@kimi-mando/shared";
import type { StepResult } from "../actions/finish-action";
import { DIALS } from "../config/dials";
import { clamp } from "../util/clamp";
import { rollPayout } from "./roll-payout";

export const nameOf = ({ filmedAt, list }: Draft): VideoName => ({ filmedAt, title: list.title });

/** Every video he has that isn't up yet: footage, drafts and the one he's posting. */
export const videosWaiting = ({ content }: WorldState): number =>
  content.drafts.length + (content.footage === null ? 0 : 1) + (content.posting === null ? 0 : 1);

/** Turns the footage into a draft, or (null: he couldn't make anything of it) into nothing. */
export function makeDraft(world: WorldState, list: ShotList | null): StepResult {
  const { footage, drafts } = world.content;
  if (footage === null) throw new Error("makeDraft called with no footage");
  const content = { ...world.content, footage: null };
  if (list === null) return { world: { ...world, content }, events: [{ type: "filmingFailed", at: world.time }] };
  const draft: Draft = { filmedAt: footage.filmedAt, mess: footage.mess, fromKimisIdea: footage.kimisIdea !== null, list };
  return {
    world: { ...world, content: { ...content, drafts: [...drafts, draft] } },
    events: [{ type: "videoFilmed", at: world.time, video: nameOf(draft) }],
  };
}

/** The video he has finished posting, which now has to be checked; null if there's none. */
export function toPost({ content, mando }: WorldState): Draft | null {
  return mando.activity?.action === "postContent" ? null : content.posting;
}

/**
 * It's up: roll the payout, add coins and followers, and let the result move
 * Mando's belief that it'll all work out (economy-and-luck.md, "Belief").
 */
export function publishVideo(world: WorldState, random: () => number): StepResult {
  const { posting } = world.content;
  if (posting === null) throw new Error("publishVideo called with nothing to post");
  const payout = rollPayout(random, posting.fromKimisIdea);
  const { change, min, max } = DIALS.belief;
  const beliefChange = payout.outcome === "viral" ? change.viralPost : payout.outcome === "decent" ? change.decentPost : 0;
  return {
    world: {
      ...world,
      coins: world.coins + payout.coins,
      mando: { ...world.mando, belief: clamp(world.mando.belief + beliefChange, min, max) },
      content: { ...world.content, posting: null, followers: world.content.followers + payout.followers },
    },
    events: [{ type: "contentPosted", at: world.time, video: nameOf(posting), ...payout }],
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

/** The draft he has finished editing, when what he did with it isn't settled yet; null if there's none. */
export function toEdit({ content: { drafts, editing }, mando }: WorldState): Draft | null {
  if (editing === null || mando.activity?.action === "editVideo") return null;
  return drafts.find(({ filmedAt }) => filmedAt === editing.filmedAt) ?? null;
}

/** Settles what he did with the draft he had open. */
export function finishEdit(world: WorldState, edit: VideoEdit): StepResult {
  const { drafts, editing } = world.content;
  const draft = drafts.find(({ filmedAt }) => filmedAt === editing?.filmedAt);
  if (draft === undefined) throw new Error("finishEdit called with no draft open");
  const done = (left: readonly Draft[], event: StepResult["events"][number]): StepResult => ({
    world: { ...world, content: { ...world.content, editing: null, drafts: left } },
    events: [event],
  });

  if (edit.decision === "bin") return done(drafts.filter((d) => d !== draft), { type: "videoBinned", at: world.time, video: nameOf(draft) });
  const put = (looked: Draft): readonly Draft[] => drafts.map((d) => (d === draft ? { ...looked, lookedOver: true } : d));
  // The same list again is no change, so it can't get a refused video past Instagram.
  if (edit.decision !== "change" || JSON.stringify(edit.list) === JSON.stringify(draft.list)) {
    return done(put(draft), { type: "videoLeftAlone", at: world.time, video: nameOf(draft) });
  }
  const { refused: _, ...rest } = draft;
  const changed: Draft = { ...rest, list: edit.list };
  return done(put(changed), { type: "videoEdited", at: world.time, video: nameOf(changed), was: draft.list.title });
}
