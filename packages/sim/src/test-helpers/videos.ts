// Videos for the tests, with only what a test cares about filled in.

import { shotListSchema, type Draft, type PostedVideo, type ShotList, type WorldState } from "@kimi-mando/shared";

export const aList = (title = "Me and my fridge"): ShotList =>
  shotListSchema.parse({ title, caption: "", shots: [{ pose: "cooking", angle: "closeUp", line: "We need to talk." }] });

/** A draft filmed at `filmedAt`, which is also what tells it from the others. */
export const aDraft = (filmedAt: number, title?: string, change: Partial<Draft> = {}): Draft => ({ filmedAt, mess: 20, fromKimisIdea: false, list: aList(title), ...change });

export const withDrafts = (world: WorldState, ...drafts: Draft[]): WorldState => ({ ...world, content: { ...world.content, drafts } });

/** A video that's up, filmed and posted at `postedAt` unless told otherwise. */
export const aPosted = (postedAt: number, title?: string, change: Partial<PostedVideo> = {}): PostedVideo => (
  { filmedAt: postedAt, postedAt, upAt: postedAt, list: aList(title), views: null, likes: null, result: null, ...change }
);

export const withPosted = (world: WorldState, ...posted: PostedVideo[]): WorldState => ({ ...world, content: { ...world.content, posted } });
