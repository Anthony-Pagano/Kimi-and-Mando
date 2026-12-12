// A new world that already has one of his videos waiting in it, so the tests on
// what's written to a file see the shape of a video too.

import type { Draft, WorldState } from "@kimi-mando/shared";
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
