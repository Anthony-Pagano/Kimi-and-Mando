import type { ActionRequest, WorldEvent, WorldState, VideoName } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { actionMinutes, checkAction } from "../actions/check-action";
import { startAction } from "../actions/start-action";
import { DIALS } from "../config/dials";
import { seq } from "../test-helpers/seq";
import { aDraft, aList, withDrafts } from "../test-helpers/videos";
import { createWorld } from "../world/create-world";
import { runTicks } from "../world/tick";
import { finishEdit, makeDraft, publishVideo, refuseVideo, toEdit, toPost, uploadFailed, videosWaiting } from "./videos";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const TICK = DIALS.time.tickMinutes;
const MINUTE = 60_000;
const fresh = () => createWorld(START);
const NIGHT_FIVE: VideoName = { filmedAt: 3, title: "Night five" };
const COUCH: VideoName = { filmedAt: 4, title: "Couch" };
const film: ActionRequest = { action: "filmContent" };
const edit = (video?: number): ActionRequest => ({ action: "editVideo", minutes: 30, ...(video === undefined ? {} : { video }) });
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

  it("keeps what it's about, and which of his videos it's too much like", () => {
    const filmed = doAction(fresh(), film).world;
    const { world } = makeDraft(filmed, aList("Fridge review"), { idea: "He reviews his fridge.", tooMuchLike: NIGHT_FIVE });
    expect(world.content.drafts).toMatchObject([{ idea: "He reviews his fridge.", tooMuchLike: NIGHT_FIVE }]);
    expect(makeDraft(filmed, aList("Fridge review"), { idea: "He reviews his fridge.", tooMuchLike: null }).world.content.drafts[0]).not.toHaveProperty("tooMuchLike");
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
    const { world, events } = publishVideo(ready, seq(0.999, 0.5));
    expect(world.coins).toBe(ready.coins + 40);
    expect(world.content).toMatchObject({ followers: ready.content.followers + 1250, posting: null });
    expect(titles(world)).toEqual(["First"]);
    expect(world.mando.belief).toBe(ready.mando.belief + DIALS.belief.change.video.viral);
    expect(events).toEqual([{ type: "contentPosted", at: world.time, video: { filmedAt: 2, title: "Second" }, outcome: "viral", coins: 40, followers: 1250 }]);
  });

  it("rolls with her idea's odds if it was her idea", () => {
    const ready = (fromKimisIdea: boolean) => runTicks(start(withDrafts(fresh(), aDraft(1, "X", { fromKimisIdea })), post()), 5 / TICK).world;
    const roll = () => seq(0.95, 0); // big with the idea (from 0.94), decent without (from 0.97)
    expect(publishVideo(ready(true), roll()).events).toContainEqual(expect.objectContaining({ outcome: "big" }));
    expect(publishVideo(ready(false), roll()).events).toContainEqual(expect.objectContaining({ outcome: "decent" }));
  });

  it("pays nothing if Instagram wouldn't take it, and he gets it back in its old place with the reason", () => {
    const ready = runTicks(start(two(), post(1)), 5 / TICK).world;
    const { world, events } = refuseVideo(ready, "it has a link in it");
    expect(world.content).toEqual({ ...ready.content, posting: null, drafts: [aDraft(1, "First", { refused: "it has a link in it" }), aDraft(2, "Second")] });
    expect(world.coins).toBe(ready.coins);
    expect(events).toEqual([{ type: "videoRefused", at: world.time, video: { filmedAt: 1, title: "First" }, reason: "it has a link in it" }]);
  });

  it("can't post a refused one until he has changed it, but can post the others", () => {
    const refused = withDrafts(fresh(), aDraft(1, "First", { refused: "it has a link in it" }), aDraft(2, "Second"));
    expect(checkAction(refused, post(1))).toMatch(/wouldn't take.*change it first/i);
    expect(checkAction(refused, post(2))).toBeNull();
  });

  it("can post one again as it is if only the upload failed", () => {
    const { world, events } = uploadFailed(runTicks(start(two(), post(1)), 5 / TICK).world);
    expect(world.content).toMatchObject({ posting: null, drafts: [aDraft(1, "First"), aDraft(2, "Second")] });
    expect(events).toEqual([{ type: "uploadFailed", at: world.time, video: { filmedAt: 1, title: "First" } }]);
    expect(checkAction(world, post(1))).toBeNull();
  });
});

describe("editing", () => {
  const refused = aDraft(2, "Second", { refused: "it has a link in it", fromKimisIdea: true, mess: 70 });
  const two = () => withDrafts(fresh(), aDraft(1, "First"), refused);
  const edited = (video = 2) => runTicks(start(two(), edit(video)), 30 / TICK).world;

  it("needs a video, at his desk, and a choice if he has more than one", () => {
    expect(checkAction(fresh(), edit())).toMatch(/no video to edit/i);
    expect(checkAction(withDrafts(fresh(), aDraft(1)), edit())).toBeNull();
    expect(checkAction(two(), edit())).toMatch(/which video.*1 to 2/i);
    expect(checkAction(two(), edit(3))).toMatch(/no video 3/i);
    expect(start(two(), edit(1)).mando.location).toBe("bedroom");
  });

  it("keeps the video among his others, and has something to answer for only once he's done", () => {
    const editing = start(two(), edit(2));
    expect(titles(editing)).toEqual(["First", "Second"]);
    expect(toEdit(editing)).toBeNull();
    expect(toEdit(edited())?.list.title).toBe("Second");
  });

  it("costs him energy and eases his boredom a little, as the dials say", () => {
    const { energy, boredomPerHour } = DIALS.mandoActions.editVideo;
    const before = two();
    const { world } = runTicks(start(before, edit(1)), 60 / TICK); // 30 minutes editing, 30 idle
    const { energy: e, boredom: b } = DIALS.needs;
    expect(world.mando.needs.energy).toBeCloseTo(before.mando.needs.energy + energy + e.perHourAwake);
    expect(world.mando.needs.boredom).toBeCloseTo(before.mando.needs.boredom + boredomPerHour / 2 + b.perHourIdle / 2);
    expect([energy, boredomPerHour]).toEqual([-5, -5]); // needs-and-actions.md
  });

  it("a change replaces the whole list and clears the refusal; the rest of it stays", () => {
    const { world, events } = finishEdit(edited(), { decision: "change", list: aList("Better") });
    expect(world.content.drafts).toEqual([aDraft(1, "First"), { filmedAt: 2, mess: 70, fromKimisIdea: true, lookedOver: true, list: aList("Better") }]);
    expect(world.content.editing).toBeNull();
    expect(events).toEqual([{ type: "videoEdited", at: world.time, video: { filmedAt: 2, title: "Better" }, was: "Second" }]);
  });

  it("a refused video he changes is about what he looked up only while it still says so; one he changes by choice still is", () => {
    const about = { topic: "lock picking", fact: null };
    const open = (draft: typeof refused) => runTicks(start(withDrafts(fresh(), aDraft(1, "First"), draft), edit(2)), 30 / TICK).world;
    const after = (draft: typeof refused, list = aList("My guardian angel teaches me to cook")) => finishEdit(open(draft), { decision: "change", list }).world.content.drafts[1]!;
    expect(after({ ...refused, about }).about).toBeUndefined();
    expect(after({ ...refused, about }, aList("Lock Picking, the legal way")).about).toEqual(about);
    expect(after({ ...refused, about }, { ...aList("Cutting the door shot"), caption: "Practice lock only #LockPicking" }).about).toEqual(about);
    const { refused: _, ...unrefused } = refused;
    expect(after({ ...unrefused, about }).about).toEqual(about);
  });

  it("a change says anew what it's about and what it's too much like; leaving it alone changes neither", () => {
    const alike = { ...aDraft(1, "First"), idea: "Old idea.", tooMuchLike: NIGHT_FIVE };
    const open = runTicks(start(withDrafts(fresh(), alike), edit(1)), 30 / TICK).world;
    const after = (...args: [Parameters<typeof finishEdit>[1], (VideoName | null)?]) => finishEdit(open, ...args).world.content.drafts[0]!;
    const list = aList("Better");
    expect(after({ decision: "change", list, idea: "New idea." }, COUCH)).toMatchObject({ idea: "New idea.", tooMuchLike: COUCH });
    const different = after({ decision: "change", list }, null);
    expect(different.idea).toBe("Old idea.");
    expect(different).not.toHaveProperty("tooMuchLike");
    expect(after({ decision: "keep" })).toMatchObject({ idea: "Old idea.", tooMuchLike: NIGHT_FIVE });
    // It couldn't be compared: nobody knows if the warning still holds, so it stays.
    expect(after({ decision: "change", list })).toMatchObject({ tooMuchLike: NIGHT_FIVE });
  });

  it("takes back the warning on his other drafts when the one they were like is binned or becomes another video", () => {
    const like = (filmedAt: number, title: string) => aDraft(filmedAt + 10, "Again", { tooMuchLike: { filmedAt, title } });
    const open = runTicks(start(withDrafts(fresh(), aDraft(1, "Fridge"), like(1, "Fridge"), like(5, "Fridge")), edit(1)), 30 / TICK).world;
    const warned = (...args: [Parameters<typeof finishEdit>[1], (VideoName | null)?]) => finishEdit(open, ...args).world.content.drafts.filter(({ tooMuchLike }) => tooMuchLike).map(({ filmedAt }) => filmedAt);
    expect(warned({ decision: "bin" })).toEqual([15]);
    expect(warned({ decision: "change", list: aList("Pigeon") }, null)).toEqual([15]);
    expect(warned({ decision: "change", list: aList("Pigeon") })).toEqual([11, 15]); // not compared
    expect(warned({ decision: "keep" })).toEqual([11, 15]);
  });

  it("the same list sent back is no change, so a refused video is still refused", () => {
    for (const same of [{ decision: "change", list: aList("Second") }, { decision: "keep" }] as const) {
      const { world, events } = finishEdit(edited(), same);
      expect(world.content.drafts).toEqual([aDraft(1, "First"), { ...refused, lookedOver: true }]);
      expect(world.content.editing).toBeNull();
      expect(events).toEqual([{ type: "videoLeftAlone", at: world.time, video: { filmedAt: 2, title: "Second" } }]);
    }
  });

  it("a binned one is gone, and the other stays", () => {
    const { world, events } = finishEdit(edited(1), { decision: "bin" });
    expect(titles(world)).toEqual(["Second"]);
    expect(world.content.editing).toBeNull();
    expect(events).toEqual([{ type: "videoBinned", at: world.time, video: { filmedAt: 1, title: "First" } }]);
  });

  it("until it's settled he can't post that one or edit another, but can post another", () => {
    const waiting = { ...edited(1), content: { ...edited(1).content, drafts: [aDraft(1, "First"), aDraft(2, "Second")] } };
    expect(checkAction(waiting, post(1))).toMatch(/still editing/i);
    expect(checkAction(waiting, edit(2))).toMatch(/still editing/i);
    expect(checkAction(waiting, post(2))).toBeNull();
    const settled = finishEdit(start(waiting, post(2)), { decision: "bin" }).world;
    expect(settled.content).toMatchObject({ drafts: [], posting: { filmedAt: 2 } });
  });

  it("with as many as he can keep, even all refused, he can still edit and bin", () => {
    const { maxDrafts } = DIALS.video;
    const full = withDrafts(fresh(), ...Array.from({ length: maxDrafts }, (_, i) => aDraft(i, `V${i}`, { refused: "it's rude" })));
    expect(checkAction(full, film)).toMatch(/post or bin one first/i);
    const { world } = finishEdit(runTicks(start(full, edit(1)), 30 / TICK).world, { decision: "bin" });
    expect(checkAction(world, film)).toBeNull();
  });
});

it("counts the one going up among the most he can have, so it always has room to come back", () => {
  const drafts = Array.from({ length: DIALS.video.maxDrafts }, (_, i) => aDraft(i, `V${i}`));
  const posted = runTicks(start(withDrafts(fresh(), ...drafts), post(1)), 5 / TICK).world;
  expect(checkAction(posted, film)).toMatch(/post or bin one first/i);
});

it("counts every video that isn't up yet", () => {
  expect(videosWaiting(fresh())).toBe(0);
  const filmed = doAction(withDrafts(fresh(), aDraft(1), aDraft(2)), film).world;
  expect(videosWaiting(filmed)).toBe(3);
  expect(videosWaiting(start(filmed, post(1)))).toBe(3);
});
