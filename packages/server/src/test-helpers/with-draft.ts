// A new world that already has one of his videos waiting in it, so the tests on
// what's written to a file see the shape of a video too.

import type { Draft, HobbyItem, PostedVideo, Topic, WorldState } from "@kimi-mando/shared";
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

/** A hobby of his he's good enough at to do, with everything a topic can have. */
const HOBBY: Topic = {
  name: "beekeeping", from: "nature", status: "interest", score: 9, touchedAt: 1, summary: "Bees dance.",
  facts: [{ text: "Bees dance.", page: "https://example.org/bees", usedAt: 1 }],
  ratings: [{ at: 1, score: 9, reason: "Bees!", about: "why bees dance" }],
  milestones: [{ at: 1, type: "kept", words: "Bees.", kimi: "Good.", other: "golf" }, { at: 1, type: "levelUp", level: 2 }],
  videos: [{ postedAt: 4, title: "Bees", upAt: 5, likes: 1, result: "dead" }],
  hobby: { since: 1, points: 70, level: 2, touchedAt: 1, today: { date: "", research: 0, video: 0, practice: 0, cheer: 0 } },
};
const ITEM: HobbyItem = { askedAt: 1, hobby: "beekeeping", level: 2, words: "a small hive", price: 10, state: "here", place: 0, hereAt: 2 };

/** The same in a live game, with another of his videos on its way up and a third that's up, and a hobby with its thing in the flat: what's saved then has every shape in it. */
export function liveWorldWithDraft(time: number): WorldState {
  const world = createWorld(time, true);
  const live = { ...world.content.live!, goingUp: [{ ...DRAFT, filmedAt: 1, postedAt: 2 }] };
  const interests = { ...world.interests, topics: [{ ...HOBBY, touchedAt: time, hobby: { ...HOBBY.hobby!, touchedAt: time } }] };
  return { ...world, interests, workshop: { open: true, lastAskedAt: 1, items: [ITEM] }, content: { ...world.content, drafts: [DRAFT], posted: [POSTED], live } };
}
