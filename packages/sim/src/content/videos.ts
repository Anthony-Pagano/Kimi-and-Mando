// Mando's videos, from footage to posted (docs/design/instagram.md):
//   1. he films: when he's done, the world holds the footage;
//   2. he writes it (an AI call, outside the simulation): makeDraft;
//   3. he posts one: when he's done, the world holds it as `posting`;
//   4. it's checked (outside too): publishVideo or refuseVideo.
// Footage and posting wait in the world until the outside part answers, so a
// restart or an AI that's down loses nothing.

import type { Draft, ShotList, VideoName, WorldState } from "@kimi-mando/shared";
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

/** Instagram wouldn't take it. Until he can fix a draft (step 9c), that's the end of it. */
export function refuseVideo(world: WorldState, reason: string): StepResult {
  const { posting } = world.content;
  if (posting === null) throw new Error("refuseVideo called with nothing to post");
  return {
    world: { ...world, content: { ...world.content, posting: null } },
    events: [{ type: "videoRefused", at: world.time, video: nameOf(posting), reason }],
  };
}
