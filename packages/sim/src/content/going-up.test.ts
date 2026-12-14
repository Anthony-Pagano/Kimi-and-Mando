import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { checkAction } from "../actions/check-action";
import { startAction } from "../actions/start-action";
import { DIALS } from "../config/dials";
import { checkKimiAction } from "../kimi/kimi-actions";
import { anInterest, FOUND } from "../test-helpers/interests";
import { aDraft, withDrafts } from "../test-helpers/videos";
import { createWorld } from "../world/create-world";
import { ruleBreaks } from "../world/rules";
import { runTicks } from "../world/tick";
import { sentVideoFailed, sendVideo, setWorking, videoIsUp } from "./going-up";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const DAY = 24 * 3_600_000;
const live = (...drafts: ReturnType<typeof aDraft>[]): WorldState => withDrafts(setWorking(createWorld(START, true), true), ...drafts);

/** He posts his `video`th draft, and the check is fine with it. */
function post(world: WorldState, video = 1): WorldState {
  const started = startAction(world, { action: "postContent", video });
  if (!started.ok) throw new Error(started.reason);
  return sendVideo(runTicks(started.world, 1).world).world;
}

describe("a live game's videos on their way up", () => {
  it("is practice unless it was started live, and then can't post until Instagram is known to work", () => {
    expect(createWorld(START).content.live).toBeNull();
    const world = withDrafts(createWorld(START, true), aDraft(1));
    expect(world.content.live).toEqual({ goingUp: [], working: false, sent: { date: "2026-12-16", count: 0 } });
    expect(checkAction(world, { action: "postContent" })).toBe("Instagram isn't working at the moment.");
    expect(checkAction(world, { action: "editVideo", minutes: 30 })).toBeNull();
    expect(checkAction(setWorking(world, true), { action: "postContent" })).toBeNull();
    expect(setWorking(createWorld(START), true).content.live).toBeNull(); // a practice game stays one
  });

  it("sends a checked video, and he isn't paid for it", () => {
    const before = live(aDraft(1, "Fridge"), aDraft(2, "Couch"));
    const started = startAction(before, { action: "postContent", video: 1 });
    if (!started.ok) throw new Error(started.reason);
    const { world, events } = sendVideo(runTicks(started.world, 1).world);
    expect(world.content.posting).toBeNull();
    expect(world.content.drafts.map((d) => d.filmedAt)).toEqual([2]);
    expect(world.content.live!.goingUp).toEqual([{ ...aDraft(1, "Fridge"), postedAt: START }]);
    expect(events).toEqual([{ type: "videoSent", at: world.time, video: { filmedAt: 1, title: "Fridge" } }]);
    expect([world.coins, world.content.followers]).toEqual([before.coins, before.content.followers]);
  });

  it("is up, or comes back to its old place to be posted again", () => {
    const sent = post(live(aDraft(1, "Fridge"), aDraft(2, "Couch")));
    const up = videoIsUp(sent, START, 0);
    expect(up.world.content.posted).toMatchObject([{ upAt: sent.time }]);
    // The world can be behind the real time: then it went up later than the world's clock says.
    expect(videoIsUp(sent, START, sent.time + 7).world.content.posted).toMatchObject([{ upAt: sent.time + 7 }]);
    expect(up.world.content.live!.goingUp).toEqual([]);
    const told = post(live(aDraft(1, "Fridge", { idea: "He reviews his fridge.", tooMuchLike: { filmedAt: 2, title: "Couch" } })));
    const [posted] = videoIsUp(told, START, 0).world.content.posted;
    expect(posted).toMatchObject({ idea: "He reviews his fridge." });
    expect(posted).not.toHaveProperty("tooMuchLike");
    expect(up.events).toEqual([{ type: "videoUp", at: sent.time, video: { filmedAt: 1, title: "Fridge" } }]);

    const back = sentVideoFailed(sent, START);
    expect(back.world.content.live!.goingUp).toEqual([]);
    expect(back.world.content.drafts).toEqual([aDraft(1, "Fridge"), aDraft(2, "Couch")]);
    expect(back.events).toEqual([{ type: "uploadFailed", at: sent.time, video: { filmedAt: 1, title: "Fridge" } }]);
    expect(post(back.world).content.live!.goingUp[0]!.postedAt).toBe(sent.time); // another upload, with its own time
    expect(() => videoIsUp(sent, 5, 0)).toThrow();
  });

  it(`lets him post ${DIALS.video.maxPostsPerDay} a day`, () => {
    const twice = post(post(live(aDraft(1), aDraft(2), aDraft(3))));
    expect(checkAction(twice, { action: "postContent" })).toBe("He has posted 2 videos today, the most in one day.");
    expect(checkAction({ ...twice, time: twice.time + DAY }, { action: "postContent" })).toBeNull();
    const tomorrow = post({ ...twice, time: twice.time + DAY });
    expect(tomorrow.content.live!.sent).toEqual({ date: "2026-12-17", count: 1 });
    expect(checkAction(withDrafts(createWorld(START), aDraft(1)), { action: "postContent" })).toBeNull(); // no limit in practice
  });

  it("counts towards the most he can keep, as it may come back, but Kimi can write her next idea", () => {
    const { maxDrafts } = DIALS.video;
    const sent = post(live(...Array.from({ length: maxDrafts }, (_, i) => aDraft(i + 1))));
    expect(checkAction(sent, { action: "filmContent" })).toMatch(new RegExp(`${maxDrafts} videos`));
    expect(ruleBreaks(sentVideoFailed(sent, START).world)).toEqual([]);
    const idea = { action: "prepareContentIdea", words: "Review your own kitchen." } as const;
    expect(checkKimiAction(post(live(aDraft(1))), idea)).toBeNull();
    const tooMany = { ...sent, content: { ...sent.content, drafts: [...sent.content.drafts, aDraft(9)] } };
    expect(ruleBreaks(tooMany).map(({ rule }) => rule)).toContain("drafts within the limit");
  });
});

describe("a video about something he looked up", () => {
  it("uses the fact up once it's on Instagram, and not before", () => {
    const fact = FOUND.facts[0]!.text;
    const start = live(aDraft(1, "Bees", { about: { topic: "bees", fact } }));
    const sent = post({ ...start, interests: { ...start.interests, topics: [anInterest("bees")] } });
    expect(sent.interests.topics[0]?.facts[0]?.usedAt).toBeUndefined();
    const up = videoIsUp(sent, sent.content.live!.goingUp[0]!.postedAt!, sent.time).world;
    expect(up.interests.topics[0]).toMatchObject({ touchedAt: sent.time, facts: [{ text: fact, usedAt: sent.time }] });
  });
});
