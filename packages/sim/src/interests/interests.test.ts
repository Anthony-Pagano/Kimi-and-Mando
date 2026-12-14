import { describe, expect, it } from "vitest";
import type { WorldState } from "@kimi-mando/shared";
import { checkAction } from "../actions/check-action";
import { startAction } from "../actions/start-action";
import { DIALS } from "../config/dials";
import { makeDraft, publishVideo } from "../content/videos";
import { aList } from "../test-helpers/videos";
import { aTopic, anInterest, DAY_MS, FOUND, MORNING, online } from "../test-helpers/interests";
import { runTicks, tick } from "../world/tick";
import {
  currentScore, fadeInterests, findTopic, foundOut, gotNowhere, interestsOf, keepInterest, newsToday, passOnInterest,
  randomTopic, rateTopic, researchToday, setNews, toRate, whyNotKeep,
} from "./interests";
import { STARTER_TOPICS } from "./starter-topics";

const QUIET = { words: "", kimi: "" };
const FIVE = ["surfing", "chess", "pottery", "darts", "yoga"];
const full = (score = 8) => FIVE.map((name) => anInterest(name, score));

function start(world: WorldState, topic: string, about?: string): WorldState {
  const started = startAction(world, { action: "research", topic, ...(about === undefined ? {} : { about }) });
  if (!started.ok) throw new Error(started.reason);
  return started.world;
}
/** He has looked it up and the pages have been read for him. */
const read = (world: WorldState, topic: string, about?: string): WorldState => {
  const done = runTicks(start(world, topic, about), DIALS.mandoActions.research.minutes / DIALS.time.tickMinutes, () => 0.99).world;
  return foundOut(done, FOUND);
};
const rated = (world: WorldState, topic: string, score: number): WorldState => rateTopic(read(world, topic), { score, reason: "Because.", from: null }).world;

describe("looking something up", () => {
  it("happens at his desk, costs energy and leaves the topic to be rated", () => {
    const begun = start(online(), "  Rock   climbing ", " the first one ");
    expect(begun.mando.location).toBe("bedroom");
    expect(begun.interests.reading).toEqual({ topic: "Rock climbing", about: "the first one", startedAt: MORNING, findings: null });
    expect(toRate(begun)).toBeNull();
    const { world } = runTicks(begun, 9, () => 0.99);
    expect(world.mando.activity).toBeNull();
    expect(toRate(world)?.topic).toBe("Rock climbing");
  });

  it("needs a search, a topic and a short one", () => {
    expect(checkAction({ ...online(), interests: { ...online().interests, online: false } }, { action: "research", topic: "bees" })).toContain("internet");
    expect(checkAction(online(), { action: "research" })).toContain("topic");
    expect(checkAction(online(), { action: "research", topic: "   " })).toContain("topic");
    expect(checkAction(online(), { action: "research", topic: "x".repeat(61) })).toContain("60");
    expect(checkAction(online(), { action: "research", topic: "bees", about: "x".repeat(61) })).toContain("60");
  });

  it("is for a few times a day, counted by the Sydney date", () => {
    let world = online();
    for (const topic of ["bees", "chess", "darts"]) world = rated(world, topic, 3);
    expect(researchToday(world)).toBe(3);
    expect(checkAction(world, { action: "research", topic: "yoga" })).toContain("3 things today");
    expect(checkAction({ ...world, time: world.time + DAY_MS }, { action: "research", topic: "yoga" })).toBeNull();
  });

  it("waits until the last one is settled", () => {
    expect(checkAction(read(online(), "bees"), { action: "research", topic: "yoga" })).toContain("making up his mind");
  });

  it("reminds him once of something he didn't keep", () => {
    const world = online({ topics: [aTopic("Beekeeping")] });
    const reason = checkAction(world, { action: "research", topic: "beekeeping" });
    expect(reason).toContain("16 Dec");
    expect(reason).toContain("4 out of 10");
    expect(reason).toContain("Too many bees.");
    expect(checkAction(world, { action: "research", topic: "beekeeping", again: true })).toBeNull();
  });

  it("doesn't remind him about an interest, and keeps the name it has", () => {
    const world = online({ topics: [anInterest("Surfing")] });
    expect(start(world, "SURFING", "big waves").interests.reading?.topic).toBe("Surfing");
  });
});

describe("rating it", () => {
  it("notes the topic with his score and his reason", () => {
    const { world, events } = rateTopic(read(online(), "bees", "their dances"), { score: 5, reason: "Alright.", from: null });
    const topic = findTopic(world, "Bees");
    expect(topic).toMatchObject({ name: "bees", from: null, status: "meh", score: 5, summary: FOUND.summary, facts: FOUND.facts, milestones: [] });
    expect(topic?.ratings).toEqual([{ at: world.time, score: 5, reason: "Alright.", about: "their dances" }]);
    expect(world.interests.reading).toBeNull();
    expect(events).toEqual([{ type: "topicRated", at: world.time, topic: "bees", about: "their dances", score: 5, reason: "Alright." }]);
  });

  it("moves an interest halfway to the new score", () => {
    expect(findTopic(rated(online({ topics: [anInterest("chess", 8)] }), "chess", 4), "chess")).toMatchObject({ status: "interest", score: 6 });
  });

  it("never takes it off his list by itself: only time does that", () => {
    const world = rated(online({ topics: [anInterest("chess", 7)] }), "chess", 1);
    expect(findTopic(world, "chess")?.score).toBe(5);
    expect(fadeInterests(world).events).toEqual([]);
    expect(fadeInterests({ ...world, time: world.time + 5 * DAY_MS }).events).toHaveLength(1);
  });

  it("waits until he has nothing else on: he can't do it in his sleep", () => {
    const world = read(online(), "bees");
    const busy = startAction(world, { action: "watchTv", minutes: 30 });
    if (!busy.ok) throw new Error(busy.reason);
    expect(toRate(world)?.topic).toBe("bees");
    expect(toRate(busy.world)).toBeNull();
  });

  it("of something that faded makes it one he's reminded of, like any other he didn't keep", () => {
    const world = rated(online({ topics: [aTopic("chess", { status: "faded" })] }), "chess", 1);
    expect(findTopic(world, "chess")?.status).toBe("meh");
    expect(checkAction(world, { action: "research", topic: "chess" })).toContain("1 out of 10");
  });

  it("keeps each fact once, and what it grew out of only if that's an interest of his", () => {
    const world = online({ topics: [anInterest("surfing"), aTopic("darts")] });
    const facts = (w: WorldState) => findTopic(w, "surfing")?.facts;
    expect(facts(rated(world, "surfing", 8))).toHaveLength(1);
    const from = (name: string) => findTopic(rateTopic(read(world, "waves"), { score: 5, reason: "", from: name }).world, "waves")?.from;
    expect(from("Surfing")).toBe("surfing");
    expect(from("darts")).toBeNull();
    expect(from("never heard of it")).toBeNull();
  });

  it("can come to nothing", () => {
    const { world, events } = gotNowhere(read(online(), "bees"), "nothingGood");
    expect(world.interests).toMatchObject({ reading: null, topics: [] });
    expect(events).toEqual([{ type: "researchFailed", at: world.time, topic: "bees", why: "nothingGood" }]);
  });
});

describe("keeping it", () => {
  it("takes a 7 or more", () => {
    const world = online({ topics: [aTopic("bees", { score: 6 }), aTopic("chess", { score: 7 })] });
    expect(whyNotKeep(world, "bees", null)).toContain("7 or more");
    expect(whyNotKeep(world, "chess", null)).toBeNull();
    expect(whyNotKeep(world, "nothing", null)).toContain("never looked up");
  });

  it("puts it on his list, with what was said about it", () => {
    const { world, events } = keepInterest(online({ topics: [aTopic("chess", { score: 7 })] }), "chess", { words: "I'm a chess guy now.", kimi: "Since when?" }, null);
    expect(interestsOf(world).map(({ name }) => name)).toEqual(["chess"]);
    expect(findTopic(world, "chess")?.milestones).toEqual([{ at: MORNING, type: "kept", words: "I'm a chess guy now.", kimi: "Since when?" }]);
    expect(events).toEqual([{ type: "interestKept", at: MORNING, topic: "chess", words: "I'm a chess guy now.", kimi: "Since when?" }]);
    expect(whyNotKeep(world, "chess", null)).toContain("already");
  });

  it("with a full list only in place of one he likes less, and not again for a few days", () => {
    const topics = [...full(7), aTopic("bees", { score: 9 }), aTopic("kites", { score: 7 }), aTopic("sloths", { score: 10 })];
    const world = online({ topics });
    expect(whyNotKeep(world, "bees", null)).toContain("5 interests");
    expect(whyNotKeep(world, "bees", "kites")).toContain("isn't one of your interests");
    expect(whyNotKeep(world, "kites", "darts")).toContain("at least as much");
    const { world: swapped, events } = keepInterest(world, "bees", QUIET, "Darts");
    expect(events[0]).toMatchObject({ type: "interestKept", topic: "bees", instead: "darts" });
    expect(findTopic(swapped, "darts")).toMatchObject({ status: "dropped", milestones: [{ type: "dropped", other: "bees" }] });
    expect(interestsOf(swapped)).toHaveLength(5);
    expect(whyNotKeep(swapped, "sloths", "yoga")).toContain("3 days");
    expect(whyNotKeep({ ...swapped, time: MORNING + 3 * DAY_MS }, "sloths", "yoga")).toBeNull();
  });

  it("refuses what isn't allowed instead of doing it anyway", () => {
    expect(() => keepInterest(online({ topics: [aTopic("bees")] }), "bees", QUIET, null)).toThrow();
  });

  it("or leaving it is noted too", () => {
    const { world, events } = passOnInterest(online({ topics: [aTopic("bees", { score: 8 })] }), "bees", { words: "Bees?", kimi: "Please no." });
    expect(findTopic(world, "bees")).toMatchObject({ status: "meh", milestones: [{ type: "passed", words: "Bees?", kimi: "Please no." }] });
    expect(events[0]?.type).toBe("interestPassed");
  });
});

describe("an interest he leaves alone", () => {
  it("loses half a point a day after 4 days, and under 5 it's off his list", () => {
    const topic = anInterest("chess", 6);
    expect(currentScore(topic, MORNING + 4 * DAY_MS)).toBe(6);
    expect(currentScore(topic, MORNING + 5 * DAY_MS)).toBe(5.5);
    const at = (days: number) => fadeInterests(online({ topics: [topic] }, MORNING + days * DAY_MS));
    expect(at(6).events).toEqual([]);
    const { world, events } = at(6.5);
    expect(events).toEqual([{ type: "interestFaded", at: world.time, topic: "chess" }]);
    expect(findTopic(world, "chess")?.status).toBe("faded");
  });

  it("fades as the clock runs, and what he didn't keep never does", () => {
    const { world, events } = tick(online({ topics: [anInterest("chess", 5, { touchedAt: MORNING - 6 * DAY_MS }), aTopic("bees", { touchedAt: 0 })] }), () => 0.99);
    expect(events.map(({ type }) => type)).toContain("interestFaded");
    expect(findTopic(world, "bees")).toMatchObject({ status: "meh", score: 4 });
  });

  it("can come back", () => {
    const world = rated(online({ topics: [aTopic("chess", { status: "faded", score: 4 })] }), "chess", 9);
    expect(whyNotKeep(world, "chess", null)).toBeNull();
  });
});

describe("a video about something he looked up", () => {
  const fact = FOUND.facts[0]?.text ?? "";
  const filmed = (world: WorldState): WorldState => ({ ...world, content: { ...world.content, footage: { filmedAt: 1, mess: 0, kimisIdea: null } } });
  const post = (world: WorldState): WorldState => {
    const made = makeDraft(filmed(world), aList(), { about: { topic: "bees", fact } }).world;
    const draft = made.content.drafts[0] ?? null;
    return publishVideo({ ...made, content: { ...made.content, drafts: [], posting: draft } }, () => 0.5).world;
  };

  it("uses the fact up and keeps the interest warm once it's posted", () => {
    const old = MORNING - 3 * DAY_MS;
    const world = post(online({ topics: [anInterest("bees", 8, { touchedAt: old })] }));
    expect(findTopic(world, "bees")).toMatchObject({ touchedAt: MORNING, facts: [{ text: fact, usedAt: MORNING }] });
    expect(world.content.posted[0]?.about).toEqual({ topic: "bees", fact });
  });

  it("changes nothing if he never looked that up", () => {
    expect(post(online()).interests).toEqual(online().interests);
  });
});

describe("ideas for a topic", () => {
  it("are everyday ones he hasn't done, one at a time, and the same one until something changes", () => {
    const world = online();
    const first = randomTopic(world) ?? "";
    expect(STARTER_TOPICS).toContain(first);
    expect(randomTopic({ ...world, time: world.time + 3_600_000 })).toBe(first);
    expect(randomTopic(online({ topics: [aTopic(first)] }))).not.toBe(first);
    expect(randomTopic(online({ topics: STARTER_TOPICS.map((name) => aTopic(name)) }))).toBeNull();
  });

  it("come round to every one of them, however many are left", () => {
    for (let left = 1; left <= STARTER_TOPICS.length; left++) {
      const world = online({ topics: STARTER_TOPICS.slice(left).map((name) => aTopic(name)) });
      const seen = new Set(Array.from({ length: left }, (_, day) => randomTopic({ ...world, time: MORNING + day * DAY_MS })));
      expect(seen.size, `${left} left`).toBe(left);
    }
  });

  it("include the day's headlines, for that day only", () => {
    const world = setNews(online(), ["a giant pumpkin"]);
    expect(newsToday(world)).toEqual(["a giant pumpkin"]);
    expect(newsToday({ ...world, time: world.time + DAY_MS })).toEqual([]);
  });

  it("has no topic twice in the list", () => {
    expect(new Set(STARTER_TOPICS.map((t) => t.toLowerCase())).size).toBe(STARTER_TOPICS.length);
    for (const topic of STARTER_TOPICS) expect(topic.length).toBeLessThanOrEqual(DIALS.interests.topicMaxChars);
  });
});
