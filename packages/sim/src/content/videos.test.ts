import type { ActionRequest, WorldEvent, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { actionMinutes, checkAction } from "../actions/check-action";
import { startAction } from "../actions/start-action";
import { DIALS } from "../config/dials";
import { seq } from "../test-helpers/seq";
import { aDraft, aList, withDrafts } from "../test-helpers/videos";
import { createWorld } from "../world/create-world";
import { runTicks } from "../world/tick";
import { makeDraft, publishVideo, refuseVideo, toPost, videosWaiting } from "./videos";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const TICK = DIALS.time.tickMinutes;
const MINUTE = 60_000;
const fresh = () => createWorld(START);
const film: ActionRequest = { action: "filmContent" };
const post = (video?: number): ActionRequest => (video === undefined ? { action: "postContent" } : { action: "postContent", video });

function start(world: WorldState, request: ActionRequest): WorldState {
  const started = startAction(world, request);
  if (!started.ok) throw new Error(started.reason);
  return started.world;
}
function doAction(world: WorldState, request: ActionRequest): { world: WorldState; events: readonly WorldEvent[] } {
  return runTicks(start(world, request), actionMinutes(request) / TICK);
}
const titles = (world: WorldState): string[] => world.content.drafts.map(({ list }) => list.title);

describe("filming", () => {
  it("leaves footage: when it was, the mess around him, and the idea Kimi gave him", () => {
    const withIdea = { ...fresh(), help: { ...fresh().help, contentIdea: "Film the empty fridge" } };
    const { world } = doAction(withIdea, film);
    expect(world.content.footage).toEqual({ filmedAt: START + 120 * MINUTE, mess: world.apartment.mess, kimisIdea: "Film the empty fridge" });
    expect(world.help.contentIdea).toBeNull();
    expect(world.content.drafts).toEqual([]);
    expect(doAction(fresh(), film).world.content.footage).toMatchObject({ kimisIdea: null });
  });

  it("becomes a draft once he has written it", () => {
    const filmed = doAction({ ...fresh(), help: { ...fresh().help, contentIdea: "Fridge" } }, film).world;
    const { filmedAt, mess } = filmed.content.footage!;
    const { world, events } = makeDraft(filmed, aList("Fridge review"));
    expect(world.content.drafts).toEqual([{ filmedAt, mess, fromKimisIdea: true, list: aList("Fridge review") }]);
    expect(world.content.footage).toBeNull();
    expect(events).toEqual([{ type: "videoFilmed", at: world.time, video: { filmedAt, title: "Fridge review" } }]);
  });

  it("comes to nothing if the footage was no good", () => {
    const { world, events } = makeDraft(doAction(fresh(), film).world, null);
    expect(world.content).toMatchObject({ footage: null, drafts: [] });
    expect(events).toEqual([{ type: "filmingFailed", at: world.time }]);
  });

  it("waits while the last footage isn't written yet, or he has as many drafts as he can keep", () => {
    expect(checkAction(doAction(fresh(), film).world, film)).toMatch(/last one/i);
    const { maxDrafts } = DIALS.video;
    const drafts = Array.from({ length: maxDrafts }, (_, i) => aDraft(START - i));
    expect(checkAction(withDrafts(fresh(), ...drafts), film)).toMatch(new RegExp(`${maxDrafts} videos`));
    expect(checkAction(withDrafts(fresh(), ...drafts.slice(1)), film)).toBeNull();
  });
});

describe("posting", () => {
  const two = () => withDrafts(fresh(), aDraft(1, "First"), aDraft(2, "Second"));

  it("needs a video", () => expect(checkAction(fresh(), post())).toMatch(/no filmed video/i));

  it("needs no choice with one video, and a real one with more", () => {
    expect(checkAction(withDrafts(fresh(), aDraft(1)), post())).toBeNull();
    expect(checkAction(two(), post())).toMatch(/which video.*1 to 2/i);
    expect(checkAction(two(), post(2))).toBeNull();
    expect(checkAction(two(), post(3))).toMatch(/no video 3/i);
  });

  it("takes the one he chose, and leaves the other", () => {
    const posting = start(two(), post(2));
    expect(titles(posting)).toEqual(["First"]);
    expect(posting.content.posting?.list.title).toBe("Second");
  });

  it("is ready to be checked only once he's done, and nothing is paid before that", () => {
    const posting = start(two(), post(2));
    expect(toPost(posting)).toBeNull();
    const { world, events } = runTicks(posting, 5 / TICK);
    expect(toPost(world)?.list.title).toBe("Second");
    expect(world.coins).toBe(posting.coins);
    expect(events.map(({ type }) => type)).toEqual(["actionFinished"]);
  });

  it("waits while the last one hasn't gone up yet", () => {
    const stuck = runTicks(start(two(), post(2)), 5 / TICK).world;
    expect(checkAction(stuck, post())).toMatch(/still going up/i);
  });

  it("pays what the dice say once it's up", () => {
    const ready = runTicks(start(two(), post(2)), 5 / TICK).world;
    const { world, events } = publishVideo(ready, seq(0.99, 0.5, 0.5));
    expect(world.coins).toBe(ready.coins + 28);
    expect(world.content).toMatchObject({ followers: ready.content.followers + 350, posting: null });
    expect(titles(world)).toEqual(["First"]);
    expect(world.mando.belief).toBe(ready.mando.belief + DIALS.belief.change.viralPost);
    expect(events).toEqual([{ type: "contentPosted", at: world.time, video: { filmedAt: 2, title: "Second" }, outcome: "viral", coins: 28, followers: 350 }]);
  });

  it("rolls with her idea's odds if it was her idea", () => {
    const ready = (fromKimisIdea: boolean) => runTicks(start(withDrafts(fresh(), aDraft(1, "X", { fromKimisIdea })), post()), 5 / TICK).world;
    const roll = () => seq(0.95, 0, 0); // viral with the idea (from 0.94), decent without (from 0.97)
    expect(publishVideo(ready(true), roll()).events).toContainEqual(expect.objectContaining({ outcome: "viral" }));
    expect(publishVideo(ready(false), roll()).events).toContainEqual(expect.objectContaining({ outcome: "decent" }));
  });

  it("pays nothing if Instagram wouldn't take it, and the video is gone", () => {
    const ready = runTicks(start(two(), post(2)), 5 / TICK).world;
    const { world, events } = refuseVideo(ready, "it has a link in it");
    expect(world.content).toEqual({ ...ready.content, posting: null });
    expect(world.coins).toBe(ready.coins);
    expect(events).toEqual([{ type: "videoRefused", at: world.time, video: { filmedAt: 2, title: "Second" }, reason: "it has a link in it" }]);
  });
});

it("counts every video that isn't up yet", () => {
  expect(videosWaiting(fresh())).toBe(0);
  const filmed = doAction(withDrafts(fresh(), aDraft(1), aDraft(2)), film).world;
  expect(videosWaiting(filmed)).toBe(3);
  expect(videosWaiting(start(filmed, post(1)))).toBe(3);
});
