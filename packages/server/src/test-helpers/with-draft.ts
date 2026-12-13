// A new world that already has one of his videos waiting in it, so the tests on
// what's written to a file see the shape of a video too.

import type { Draft, PostedVideo, WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";

export const DRAFT: Draft = {
  filmedAt: 0,
  mess: 20,
  fromKimisIdea: false,
  list: {
    title: "Me and my fridge",
    caption: "Two stars.",
    shots: [{ pose: "cooking", angle: "closeUp", face: "bored", line: "We need to talk.", onScreen: "", move: "still", sound: "none", speed: "normal" }],
  },
};

export function worldWithDraft(time: number): WorldState {
  const world = createWorld(time);
  return { ...world, content: { ...world.content, drafts: [DRAFT] } };
}

/** One that's up and has its result, which he hasn't thought over yet. */
const POSTED: PostedVideo = { filmedAt: 3, list: DRAFT.list, postedAt: 4, upAt: 5, views: 12, likes: 1, result: "dead", settledAt: 6 };

/** The same in a live game, with another of his videos on its way up and a third that's up: what's saved then has every shape in it. */
export function liveWorldWithDraft(time: number): WorldState {
  const world = createWorld(time, true);
  const live = { ...world.content.live!, goingUp: [{ ...DRAFT, filmedAt: 1, postedAt: 2 }] };
  return { ...world, content: { ...world.content, drafts: [DRAFT], posted: [POSTED], live } };
}
