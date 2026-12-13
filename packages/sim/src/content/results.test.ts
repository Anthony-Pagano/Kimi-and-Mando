import type { PostedVideo, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { DIALS } from "../config/dials";
import { aDraft, aPosted, withPosted } from "../test-helpers/videos";
import { createWorld } from "../world/create-world";
import { rentDay } from "../world/rent-day";
import { ruleBreaks } from "../world/rules";
import { runTicks } from "../world/tick";
import { noted, outcomeFor, setFollowers, takeNumbers, toNote } from "./results";
import { publishVideo } from "./videos";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const HOUR = 3_600_000;
const { resultHours, noNumbersDays, weeklyCoins, deadInARow, postedKept } = DIALS.video;
const DUE = START + resultHours * HOUR;

/** A live game at `time`, with these videos up since START unless they say otherwise. */
const live = (time: number, ...posted: PostedVideo[]): WorldState => ({ ...withPosted(createWorld(START, true), ...posted), time });
const numbers = (views: number | null, at = DUE) => ({ views, likes: views === null ? null : 3, at });
const video = (postedAt: number, more: Partial<PostedVideo> = {}) => aPosted(postedAt, `V${postedAt}`, { upAt: START, ...more });

describe("what a number of views is", () => {
  it("has five results, each from ten times the views of the one before", () => {
    const edges = [0, 999, 1_000, 9_999, 10_000, 99_999, 100_000, 999_999, 1_000_000, 40_000_000];
    expect(edges.map(outcomeFor)).toEqual(["dead", "dead", "eh", "eh", "decent", "decent", "big", "big", "viral", "viral"]);
  });
});

describe("a live video's result", () => {
  it("comes once, 48 hours after it went up, with coins and belief", () => {
    const before = live(DUE, video(1));
    const { world, events } = takeNumbers(before, 1, numbers(12_000));
    expect(events).toEqual([{ type: "videoResult", at: DUE, video: { filmedAt: 1, title: "V1" }, outcome: "decent", coins: 5, views: 12_000, likes: 3 }]);
    expect(world.coins).toBe(before.coins + 5);
    expect(world.mando.belief).toBe(before.mando.belief + 5);
    expect(world.content.posted).toEqual([video(1, { views: 12_000, likes: 3, result: "decent", settledAt: DUE })]);
    expect(ruleBreaks(world)).toEqual([]);

    const later = takeNumbers({ ...world, time: DUE + HOUR }, 1, numbers(5_000_000, DUE + HOUR));
    expect(later.events).toEqual([]);
    expect(later.world.coins).toBe(world.coins);
    expect(later.world.content.posted[0]).toMatchObject({ views: 5_000_000, result: "decent" }); // he can still see it grow
  });

  it("waits until both the world's clock and the real one are 48 hours on", () => {
    for (const [time, at] of [[DUE - 1, DUE], [DUE, DUE - 1]] as const) {
      const { world, events } = takeNumbers(live(time, video(1)), 1, numbers(12_000, at));
      expect(events).toEqual([]);
      expect(world.content.posted[0]).toMatchObject({ views: 12_000, result: null });
    }
  });

  it("is dead if Instagram has had no numbers for it for 7 days, and not before", () => {
    const gone = START + noNumbersDays * 24 * HOUR;
    expect(takeNumbers(live(gone - 1, video(1)), 1, numbers(null, gone)).events).toEqual([]);
    expect(takeNumbers(live(gone, video(1)), 1, numbers(null, gone - 1)).events).toEqual([]);
    expect(takeNumbers(live(gone, video(1)), 1, numbers(null, gone)).events).toEqual([
      { type: "videoResult", at: gone, video: { filmedAt: 1, title: "V1" }, outcome: "dead", coins: 0, views: null, likes: null },
    ]);
  });

  it("keeps the last numbers it had if there are none now, and goes by them", () => {
    const { events } = takeNumbers(live(DUE, video(1, { views: 1_500, likes: 9 })), 1, numbers(null));
    expect(events).toEqual([]); // still within the 7 days: they may come back
    const gone = START + noNumbersDays * 24 * HOUR;
    expect(takeNumbers(live(gone, video(1, { views: 1_500, likes: 9 })), 1, numbers(null, gone)).events).toMatchObject([{ outcome: "eh", views: 1_500, likes: 9 }]);
  });
});

describe("the most videos can pay in a week", () => {
  it("cuts what goes past it, says so, and starts again after the rent", () => {
    const start = live(DUE, video(1), video(2), video(3));
    const rich = { ...start, coins: 0, mando: { ...start.mando, belief: 0 } };
    const one = takeNumbers(rich, 1, numbers(2_000_000)).world;
    const two = takeNumbers(one, 2, numbers(2_000_000));
    expect([one.coins, two.world.coins]).toEqual([40, weeklyCoins]);
    expect(two.events).toMatchObject([{ outcome: "viral", coins: 20, capped: true }]);
    const three = takeNumbers(two.world, 3, numbers(1_000));
    expect(three.events).toMatchObject([{ outcome: "eh", coins: 0, capped: true }]);
    expect(three.world.mando.belief).toBeGreaterThan(two.world.mando.belief); // it did well all the same

    const nextWeek = rentDay(two.world).world;
    expect(nextWeek.content.earnedThisWeek).toBe(0);
    expect(takeNumbers(nextWeek, 3, numbers(1_000)).events).toMatchObject([{ outcome: "eh", coins: 1 }]);
  });

  it("can never pay the rent", () => expect(weeklyCoins).toBeLessThan(DIALS.economy.rentPerWeek));

  it("is the same in practice", () => {
    const ready = { ...createWorld(START), content: { ...createWorld(START).content, earnedThisWeek: weeklyCoins - 10, posting: { ...aDraft(1), postedAt: START } } };
    const { world, events } = publishVideo(ready, () => 0.999);
    expect(events).toMatchObject([{ type: "contentPosted", outcome: "viral", coins: 10, capped: true }]);
    expect(world.content.earnedThisWeek).toBe(weeklyCoins);
  });
});

describe("dead videos in a row", () => {
  const all = Array.from({ length: 2 * deadInARow + 2 }, (_, i) => video(i + 1));
  /** Decides them one after another, and says at which the line came. */
  function saidAt(views: (i: number) => number): number[] {
    let world = live(DUE, ...all);
    return all.flatMap(({ postedAt }, i) => {
      const step = takeNumbers(world, postedAt, numbers(views(i + 1)));
      world = step.world;
      return step.events.some((e) => e.type === "videosAllDied" && e.count === deadInARow) ? [i + 1] : [];
    });
  }

  it("are said once, at the fifth, and again only after one that wasn't", () => {
    expect(saidAt(() => 10)).toEqual([5]);
    expect(saidAt((i) => (i === 6 ? 1_000 : 10))).toEqual([5, 11]);
    expect(saidAt((i) => (i % 5 === 0 ? 1_000 : 10))).toEqual([]);
  });
});

describe("the videos the world keeps", () => {
  it("are his last few, and every one that isn't decided yet", () => {
    const old = video(1);
    const decided = Array.from({ length: postedKept + 3 }, (_, i) => video(i + 2, { result: "dead" }));
    const world = live(DUE, old, ...decided);
    const { content } = publishVideo({ ...world, content: { ...world.content, live: null, posting: { ...aDraft(99), postedAt: 99 } } }, () => 0).world;
    expect(content.posted.map(({ postedAt }) => postedAt)).toEqual([1, ...Array.from({ length: postedKept - 1 }, (_, i) => i + 6), 99]);
  });

  it("a posted practice video is there with its result at once", () => {
    const ready = { ...createWorld(START), content: { ...createWorld(START).content, posting: { ...aDraft(1, "Fridge"), postedAt: 7 } } };
    expect(publishVideo(ready, () => 0).world.content.posted).toEqual([aPosted(7, "Fridge", { filmedAt: 1, upAt: START, result: "dead" })]);
  });
});

describe("his real followers", () => {
  it("start from none, and an eviction doesn't cost him any", () => {
    const start = createWorld(START, true);
    expect(start.content).toMatchObject({ followers: 0, followersAtLastCheck: 0 });
    const followed = setFollowers(start, 212);
    const { world, events } = rentDay(followed);
    expect(world.content.followers).toBe(212);
    expect(events).toContainEqual(expect.objectContaining({ type: "evicted", followersLost: 0 }));
  });

  it("never change a practice game's", () => {
    const practice = createWorld(START);
    expect(setFollowers(practice, 5)).toBe(practice);
  });

  it("checking his stats shows each video's views and likes, if there are any yet", () => {
    const world = live(START, video(1, { views: 312, likes: 4 }), video(2));
    const checking = { ...world, mando: { ...world.mando, activity: { action: "checkFollowerStats" as const, startedAt: START, endsAt: START + 5 * 60_000 } } };
    expect(runTicks(checking, 1).events).toContainEqual(
      expect.objectContaining({ type: "statsChecked", videos: [{ video: { filmedAt: 1, title: "V1" }, views: 312, likes: 4 }] }),
    );
  });
});

describe("what he still has to think over", () => {
  it("is the oldest decided video without a note, in a live game", () => {
    const world = live(DUE, video(1, { result: "dead", noted: true }), video(2, { result: "eh" }), video(3, { result: "dead" }), video(4));
    expect(toNote(world)?.postedAt).toBe(2);
    expect(toNote(noted(noted(world, 2), 3))).toBeNull();
    expect(toNote({ ...world, content: { ...world.content, live: null } })).toBeNull(); // the dice have nothing to teach him
  });
});
