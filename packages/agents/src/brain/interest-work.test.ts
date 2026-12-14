import type { WorldState } from "@kimi-mando/shared";
import { createWorld, findTopic, startAction, tick } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { loadInterestTools, type InterestTools } from "../interests/interest-prompts";
import type { FoundPage, WebSearch } from "../web/search";
import { fakeClient, kimiReply, reply, scriptedClient, fakeVideoTools, videoReply } from "./fake-client";
import { interestWork } from "./interest-work";
import { NEW_KIMI_MIND } from "./kimi-turn";
import { NEW_MIND } from "./mando-turn";
import { runBoth } from "./run-both";
import { loadPromptSet } from "../prompt/prompt-set";

const EARLY = Date.parse("2026-12-15T18:00:00Z"); // Wed 05:00 Sydney: before the headlines
const HOUR = 3_600_000;
const PAGE: FoundPage = { url: "https://example.org/bees", title: "Bees", text: "PAGE-TEXT bees dance" };
const READ = JSON.stringify({ summary: "Bees dance to say where flowers are.", facts: [{ text: "A bee visits thousands of flowers a day.", page: 1 }] });
const RATED = JSON.stringify({ score: 4, reason: "Too busy for me.", from: null });

function tools(search: Partial<WebSearch>, ...replies: (string | Error)[]) {
  const asked: string[] = [];
  const client = fakeClient(...replies);
  const full: WebSearch = { available: () => true, search: async (query) => (asked.push(query), [PAGE]), ...search };
  return { tools: loadInterestTools(client, full), asked, client };
}
const work = (world: WorldState, with_: InterestTools | undefined) => interestWork(world, NEW_MIND, NEW_KIMI_MIND, with_);

/** He has just finished looking up bees. */
function finished(about?: string): WorldState {
  const start = createWorld(EARLY);
  const started = startAction({ ...start, interests: { ...start.interests, online: true } }, { action: "research", topic: "bees", ...(about === undefined ? {} : { about }) });
  if (!started.ok) throw new Error(started.reason);
  let { world } = started;
  while (world.mando.activity !== null) ({ world } = tick(world, () => 0.99));
  return world;
}

describe("after he has looked something up", () => {
  it("searches for his words only, reads it for him, and he rates it", async () => {
    const { tools: t, asked, client } = tools({}, READ, RATED);
    const { world, events, troubles } = await work(finished("their dances"), t);
    expect(asked).toEqual(["bees their dances"]);
    const { tools: plain, asked: askedPlain } = tools({}, READ, RATED);
    await work(finished(), plain);
    expect(askedPlain).toEqual(["strange and funny facts about bees"]);
    expect(events.map(({ type }) => type)).toEqual(["topicRated"]);
    expect(findTopic(world, "bees")).toMatchObject({ score: 4, facts: [{ page: PAGE.url }] });
    expect(troubles).toEqual([]);
    expect(client.prompts[0]?.user).toContain("PAGE-TEXT");
    expect(client.prompts[1]?.user, "he never sees the page itself, or its address").not.toMatch(/PAGE-TEXT|example\.org/);
  });

  it("finds nothing good when there's nothing there", async () => {
    const { tools: t } = tools({ search: async () => [] }, READ);
    expect((await work(finished(), t)).events).toMatchObject([{ type: "researchFailed", why: "nothingGood" }]);
  });

  it("tries again at the next step while the search is down, and after two hours lets it go", async () => {
    const { tools: t } = tools({ search: async () => Promise.reject(new Error("no answer")) }, READ);
    const now = finished();
    const first = await work(now, t);
    expect(first).toMatchObject({ events: [], troubles: [{ reason: "no answer", unreachable: true }] });
    expect(first.world.interests.reading).not.toBeNull();
    const last = await work({ ...first.world, time: now.time + 2 * HOUR }, t);
    expect(last.events).toMatchObject([{ type: "researchFailed", why: "noInternet" }]);
    expect(last.world.interests.reading).toBeNull();
  });

  it("doesn't search again when only the reading failed", async () => {
    const { tools: t, asked } = tools({}, new Error("down"), READ, RATED);
    const first = await work(finished(), t);
    expect(first.troubles).toMatchObject([{ unreachable: true }]);
    expect((await work(first.world, t)).events.map(({ type }) => type)).toEqual(["topicRated"]);
    expect(asked).toHaveLength(1);
    // The next thing he looks up is a search of its own, also if it's the same topic.
    await work({ ...finished(), interests: { ...finished().interests, reading: { topic: "bees", about: null, startedAt: EARLY + HOUR, findings: null } } }, t);
    expect(asked).toHaveLength(2);
  });

  it("doesn't search again for what it has read already", async () => {
    const { tools: t, asked } = tools({}, READ, new Error("down"));
    const first = await work(finished(), t);
    expect(first.world.interests.reading?.findings?.summary).toContain("Bees dance");
    const { tools: later, asked: askedLater } = tools({}, RATED);
    expect((await work(first.world, later)).events.map(({ type }) => type)).toEqual(["topicRated"]);
    expect([asked.length, askedLater.length]).toEqual([1, 0]);
  });

  it("without a search, or with none left, he isn't offered it and nothing else changes", async () => {
    const world = createWorld(EARLY + 5 * HOUR);
    expect(await work(world, undefined)).toEqual({ world, events: [], troubles: [] });
    const { tools: t, client } = tools({ available: () => false }, READ);
    expect((await work(world, t)).world).toEqual(world);
    expect(client.prompts).toEqual([]);
  });
});

describe("the headlines", () => {
  const NEWS = JSON.stringify({ topics: ["a giant pumpkin"] });

  it("are read once a day, from the morning on", async () => {
    const { tools: t, asked } = tools({}, NEWS);
    const early = await work(createWorld(EARLY), t);
    expect(early.world.interests.news).toBeNull();
    const morning = await work({ ...early.world, time: EARLY + 2 * HOUR }, t);
    expect(morning.world.interests.news).toEqual({ date: "2026-12-16", topics: ["a giant pumpkin"] });
    const noon = await work({ ...morning.world, time: EARLY + 7 * HOUR }, t);
    expect(noon.world).toEqual({ ...morning.world, time: EARLY + 7 * HOUR });
    expect(asked).toHaveLength(1);
    await work({ ...noon.world, time: EARLY + 26 * HOUR }, t);
    expect(asked).toHaveLength(2);
  });

  it("are left for the day if they can't be read", async () => {
    const { tools: t } = tools({ search: async () => Promise.reject(new Error("no answer")) }, NEWS);
    const { world, troubles } = await work(createWorld(EARLY + 3 * HOUR), t);
    expect(world.interests.news).toEqual({ date: "2026-12-16", topics: [] });
    expect(troubles).toEqual([{ reason: "Couldn't read the news: no answer", unreachable: false }]);
  });
});

describe("a day with the two of them", () => {
  const ALL = JSON.stringify({ topics: ["a giant pumpkin"], summary: "Bees dance.", facts: [{ text: "Bees like flowers.", page: 1 }], score: 8, reason: "HIS-REASON", from: null, want: true, words: "I'm a bee guy now.", instead: null, speech: "Bees work all day, you know.", keep: true });

  it("he finds an interest, and Kimi knows what he said but never his score, his reason or what he read", async () => {
    const mandoClient = scriptedClient((n) => [JSON.stringify({ thought: "Hm.", speech: "", action: "research", topic: "beekeeping" }), reply("watchTv", 60), reply("scrollPhone", 30)][n % 3] ?? "");
    const kimiClient = scriptedClient(() => kimiReply("wait"));
    const { world } = await runBoth(createWorld(EARLY), {
      ...loadPromptSet(), videos: fakeVideoTools(videoReply("Fridge")), interests: tools({}, ALL).tools, random: () => 0.5, minutes: 8 * 60, mandoClient, kimiClient,
    });
    expect(findTopic(world, "beekeeping")?.status).toBe("interest");
    const hers = kimiClient.prompts.map(({ user }) => user);
    expect(hers.some((text) => text.includes("What he's into: beekeeping."))).toBe(true);
    expect(hers.some((text) => text.includes('he said "I\'m a bee guy now.", you said "Bees work all day, you know."'))).toBe(true);
    for (const text of hers) expect(text).not.toMatch(/HIS-REASON|Bees dance|Bees like flowers|out of 10|giant pumpkin/);
    const his = mandoClient.prompts.map(({ user }) => user);
    expect(his.some((text) => text.includes("beekeeping (8)"))).toBe(true);
    expect(his.some((text) => text.includes("a giant pumpkin"))).toBe(true);
    expect(his.some((text) => text.includes("What you read: Bees dance."))).toBe(true);
    for (const text of his) expect(text).not.toContain("example.org");
  });
});
