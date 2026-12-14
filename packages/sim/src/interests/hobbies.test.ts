import { describe, expect, it } from "vitest";
import type { Hobby, PostedVideo, Topic, WorldState } from "@kimi-mando/shared";
import { isBig } from "../actions/catalogue";
import { checkAction } from "../actions/check-action";
import { startAction } from "../actions/start-action";
import { DIALS } from "../config/dials";
import { makeDraft, publishVideo } from "../content/videos";
import { aTopic, anInterest, DAY_MS, FOUND, MORNING, online } from "../test-helpers/interests";
import { aList } from "../test-helpers/videos";
import { runTicks, tick } from "../world/tick";
import { currentPoints, earn, hobbiesOf, levelName, updateHobbies, videoTurnedOut } from "./hobbies";
import { fadeInterests, findTopic, keepInterest, rateTopic, videoWasAbout, whyNotKeep } from "./interests";

const NONE = { date: "", research: 0, video: 0, practice: 0, cheer: 0 };
const aHobby = (name: string, points = 0, level = 1, change: Partial<Hobby> = {}): Topic =>
  anInterest(name, 9, { hobby: { since: MORNING, points, level, touchedAt: MORNING, today: NONE, ...change } });
/** On his list for `days`, and looked up `times`. */
const stuckWith = (times: number, days: number, score = 8): Topic =>
  anInterest("chess", score, {
    ratings: Array.from({ length: times }, () => ({ at: MORNING, score, reason: "Love it." })),
    milestones: [{ at: MORNING - days * DAY_MS, type: "kept" }],
  });
const points = (world: WorldState, name = "chess") => findTopic(world, name)?.hobby?.points;
const types = (events: readonly { type: string }[]) => events.map(({ type }) => type);

describe("becoming a hobby", () => {
  it("takes coming back 8 times, a 6 and 3 days on his list", () => {
    const { world, events } = updateHobbies(online({ topics: [stuckWith(8, 3, 6)] }));
    expect(events).toEqual([{ type: "hobbyStarted", at: MORNING, topic: "chess" }]);
    expect(findTopic(world, "chess")).toMatchObject({ status: "interest", hobby: { since: MORNING, points: 0, level: 1 }, milestones: [{ type: "kept" }, { type: "hobby" }] });
    expect(updateHobbies(world).events).toEqual([]);
    for (const short of [stuckWith(7, 3), stuckWith(8, 2.9), stuckWith(8, 3, 5.9), { ...stuckWith(8, 3), status: "dropped" as const }]) {
      expect(updateHobbies(online({ topics: [short] })).events).toEqual([]);
    }
  });

  it("counts a video about it as coming back, just like a look-up", () => {
    const videos = (count: number) => Array.from({ length: count }, (_, i) => ({ postedAt: MORNING - i, title: "Check", upAt: MORNING, likes: null, result: null }));
    expect(updateHobbies(online({ topics: [{ ...stuckWith(3, 3, 6.25), videos: videos(4) }] })).events).toEqual([]);
    expect(types(updateHobbies(online({ topics: [{ ...stuckWith(3, 3, 6.25), videos: videos(5) }] })).events)).toEqual(["hobbyStarted"]);
  });

  it("can still happen after an off day, with the 6s and 7s he really gives", () => {
    // The scores of one of his topics, and what they leave it at each time: one 6 takes a 7 to 6.5.
    let world = online({ topics: [stuckWith(1, 3, 7)] });
    for (const score of [6, 7, 7, 6, 7, 7, 7]) {
      expect(updateHobbies(world).events).toEqual([]);
      ({ world } = rateTopic({ ...world, interests: { ...world.interests, reading: { topic: "chess", about: null, startedAt: MORNING, findings: FOUND } } }, { score, reason: "Alright.", from: null }));
    }
    expect(types(updateHobbies(world).events)).toEqual(["hobbyStarted"]);
  });

  it("counts the days from the last time he took it up", () => {
    const back = { ...stuckWith(8, 30), milestones: [{ at: MORNING - 30 * DAY_MS, type: "kept" as const }, { at: MORNING - 9 * DAY_MS, type: "faded" as const }, { at: MORNING - DAY_MS, type: "kept" as const }] };
    expect(updateHobbies(online({ topics: [back] })).events).toEqual([]);
  });

  it("happens by itself as the clock runs", () => {
    expect(types(tick(online({ topics: [stuckWith(8, 3)] }), () => 0.99).events)).toContain("hobbyStarted");
  });
});

describe("getting better at it", () => {
  it("gives points, each only so often in a day", () => {
    let world = online({ topics: [aHobby("chess")] });
    const steps = [] as (number | undefined)[];
    for (const what of ["research", "research", "research", "video", "video", "practice", "practice", "cheer", "cheer"] as const) {
      ({ world } = earn(world, "Chess", what));
      steps.push(points(world));
    }
    expect(steps).toEqual([10, 15, 15, 30, 38, 63, 63, 68, 68]);
    ({ world } = earn({ ...world, time: world.time + DAY_MS }, "chess", "research"));
    expect(points(world)).toBe(78);
  });

  it("is only for hobbies", () => {
    const world = online({ topics: [anInterest("chess")] });
    expect(earn(world, "chess", "research")).toEqual({ world, events: [] });
    expect(earn(world, "never heard of it", "research")).toEqual({ world, events: [] });
  });

  it("takes him to the next level, and says so", () => {
    const { world, events } = earn(online({ topics: [aHobby("chess", 55)] }), "chess", "research");
    expect(events).toEqual([{ type: "hobbyLevel", at: MORNING, topic: "chess", level: 2, name: "Hobbyist", up: true }]);
    expect(findTopic(world, "chess")).toMatchObject({ hobby: { points: 65, level: 2 }, milestones: [{ type: "levelUp", level: 2 }] });
    expect([1, 2, 3, 4, 5].map(levelName)).toEqual(["Curious", "Hobbyist", "Into it", "Obsessed", "Master"]);
  });

  it("comes from looking it up again", () => {
    const world = online({ topics: [aHobby("chess", 55)], reading: { topic: "chess", about: null, startedAt: MORNING, findings: FOUND } });
    const step = rateTopic(world, { score: 9, reason: "More.", from: null });
    expect(types(step.events)).toEqual(["topicRated", "hobbyLevel"]);
    expect(points(step.world)).toBe(65);
  });

  it("comes from a video about it that's up, and more from one that did well", () => {
    const start = online({ topics: [aHobby("chess")] });
    const made = makeDraft({ ...start, content: { ...start.content, footage: { filmedAt: 1, mess: 0, kimisIdea: null } } }, aList(), { about: { topic: "chess", fact: null } }).world;
    const posting = made.content.drafts[0] ?? null;
    const post = (dice: number) => publishVideo({ ...made, content: { ...made.content, drafts: [], posting } }, () => dice).world;
    expect(points(post(0))).toBe(15);
    expect(findTopic(post(0), "chess")?.videos).toMatchObject([{ title: aList().title, upAt: MORNING, result: "dead" }]);
    expect(points(post(0.9999))).toBe(15 + DIALS.interests.hobbies.videoResult.viral);
  });
});

describe("the videos about it", () => {
  const video = (postedAt: number, about = "chess"): PostedVideo => ({ filmedAt: 1, postedAt, upAt: MORNING, list: aList(), views: null, likes: null, result: null, about: { topic: about, fact: null } }) as PostedVideo;

  it("are still there after he looks it up again, and get their result", () => {
    let { world } = videoWasAbout(online({ topics: [aHobby("chess")], reading: { topic: "chess", about: null, startedAt: MORNING, findings: FOUND } }), video(1));
    ({ world } = rateTopic(world, { score: 9, reason: "More.", from: null }));
    ({ world } = videoWasAbout(world, video(2)));
    const before = points(world) ?? 0;
    ({ world } = videoTurnedOut(world, { ...video(1), likes: 30 }, "decent"));
    expect(findTopic(world, "chess")?.videos).toMatchObject([{ postedAt: 1, likes: 30, result: "decent" }, { postedAt: 2, likes: null, result: null }]);
    expect(points(world)).toBe(before + DIALS.interests.hobbies.videoResult.decent);
  });
});

describe("doing it", () => {
  const at = (level: number, time = MORNING + 4 * 3_600_000) => ({ ...online({ topics: [aHobby("chess", [0, 60, 180, 400, 800][level - 1], level, { touchedAt: time })] }), time });

  it("is for those who are good enough at it", () => {
    expect(checkAction(at(1), { action: "practiseHobby", topic: "chess" })).toContain("Hobbyist");
    expect(checkAction(at(2), { action: "practiseHobby", topic: "chess" })).toBeNull();
    expect(checkAction(at(2), { action: "hobbyTrip", topic: "chess" })).toContain("Into it");
    expect(checkAction(at(3), { action: "hobbyTrip", topic: "Chess" })).toBeNull();
    expect(checkAction(at(3), { action: "teachKimi", topic: "chess" })).toContain("Obsessed");
    expect(checkAction(at(4), { action: "teachKimi", topic: "chess" })).toBeNull();
    expect(checkAction(at(4), { action: "teachKimi", topic: "darts" })).toContain("isn't a hobby");
    expect(checkAction(online(), { action: "practiseHobby" })).toContain("no hobby");
  });

  it("needs no name when he has just the one", () => {
    expect(checkAction(at(2), { action: "practiseHobby" })).toBeNull();
    const two = online({ topics: [aHobby("chess", 60, 2), aHobby("darts", 60, 2)] });
    expect(checkAction(two, { action: "practiseHobby" })).toContain("chess, darts");
  });

  it("is possible by day only, for going out", () => {
    expect(checkAction(at(3, MORNING + 16 * 3_600_000), { action: "hobbyTrip", topic: "chess" })).not.toBeNull();
    expect(isBig("hobbyTrip")).toBe(true);
  });

  it("doesn't end halfway because the interest goes cold", () => {
    const { below, afterDays, perDay } = DIALS.interests.fading;
    // It drops under the limit 30 minutes from now.
    const cold = { ...aHobby("chess", 60, 2), score: below + 1, touchedAt: MORNING - (afterDays + 1 / perDay) * DAY_MS + 30 * 60_000 };
    const started = startAction(online({ topics: [cold] }), { action: "practiseHobby" });
    if (!started.ok) throw new Error(started.reason);
    const { world, events } = runTicks(started.world, DIALS.mandoActions.practiseHobby.minutes / DIALS.time.tickMinutes + 1, () => 0.99);
    expect(types(events)).not.toContain("interestFaded");
    expect(points(world)).toBe(85);
  });

  it("gives points when he's done, and keeps the interest warm", () => {
    const started = startAction(at(2), { action: "practiseHobby" });
    if (!started.ok) throw new Error(started.reason);
    expect(started.world.mando.activity?.hobby).toBe("chess");
    const { world, events } = runTicks(started.world, DIALS.mandoActions.practiseHobby.minutes / DIALS.time.tickMinutes, () => 0.99);
    expect(points(world)).toBe(85);
    expect(findTopic(world, "chess")?.touchedAt).toBe(world.time);
    expect(events).toContainEqual({ type: "actionFinished", at: world.time, action: "practiseHobby", hobby: "chess" });
  });
});

describe("letting it slide", () => {
  const later = (days: number, from = aHobby("chess", 65, 2)) => updateHobbies(online({ topics: [from] }, MORNING + days * DAY_MS));

  it("costs points after 3 days, and then a level", () => {
    expect(later(3).events).toEqual([]);
    const { world, events } = later(4);
    expect(events).toEqual([{ type: "hobbyLevel", at: world.time, topic: "chess", level: 1, name: "Curious", up: false }]);
    expect(findTopic(world, "chess")?.milestones).toMatchObject([{ type: "levelDown", level: 1 }]);
    expect(updateHobbies(world).events).toEqual([]);
  });

  it("starts counting again from anything he does, but not from Kimi cheering him on: that only slows it down", () => {
    const after = (what: "research" | "cheer") => {
      const start = online({ topics: [aHobby("chess", 100, 2)] }, MORNING + 2 * DAY_MS);
      const { world } = earn(start, "chess", what);
      const hobby = findTopic(world, "chess")?.hobby;
      return hobby && currentPoints(hobby, MORNING + 5 * DAY_MS);
    };
    expect(after("research")).toBe(110);
    expect(after("cheer")).toBe(85);
  });

  it("goes by the day in Sydney", () => {
    // 23:30 and 00:30 in Sydney, which are the same day in London.
    const evening = Date.parse("2026-12-16T12:30:00Z");
    const first = earn(online({ topics: [aHobby("chess")] }, evening), "chess", "cheer").world;
    expect(points(earn({ ...first, time: evening + 3_600_000 }, "chess", "cheer").world)).toBe(10);
  });

  it("never goes below nothing, and he picks up from where he is", () => {
    const { world } = later(40);
    const hobby = findTopic(world, "chess")?.hobby;
    expect(hobby && currentPoints(hobby, world.time)).toBe(0);
    expect(points(earn(world, "chess", "research").world)).toBe(10);
  });

  it("ends the hobby once the interest is off his list", () => {
    const { world } = fadeInterests(online({ topics: [aHobby("chess", 65, 2)] }, MORNING + 20 * DAY_MS));
    expect(findTopic(world, "chess")).toMatchObject({ status: "faded" });
    expect(findTopic(world, "chess")?.hobby).toBeUndefined();
    expect(hobbiesOf(world)).toEqual([]);
  });
});

describe("giving up a hobby for something new", () => {
  const list = (newScore: number, level: number) =>
    online({ topics: [...["a", "b", "c", "d"].map((name) => anInterest(name, 10)), { ...aHobby("chess", 60, level), score: 8 }, aTopic("bees", { score: newScore })] });

  it("only takes something he likes more, until he's Obsessed: then it takes a 9", () => {
    for (const level of [1, 2, 3]) expect(whyNotKeep(list(8.5, level), "bees", "chess")).toBeNull();
    expect(whyNotKeep(list(7.5, 2), "bees", "chess")).toContain("at least as much");
    for (const level of [4, 5]) expect(whyNotKeep(list(8.5, level), "bees", "chess")).toContain("9 or more");
    expect(whyNotKeep(list(9, 5), "bees", "chess")).toBeNull();
    const { world } = keepInterest(list(8.5, 3), "bees", { words: "", kimi: "" }, "chess");
    expect(findTopic(world, "chess")).toMatchObject({ status: "dropped" });
    expect(findTopic(world, "chess")?.hobby).toBeUndefined();
  });
});
