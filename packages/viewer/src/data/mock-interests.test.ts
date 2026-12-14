import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { standingOf, STANDINGS } from "../ui/interest-words";
import { mockInterests } from "./mock-interests";
import { clockMinutes, MOCK_DAY } from "./mock-script";

const map = mockInterests(VISUALS);
const { topics } = map;
const named = (name: string) => topics.find((topic) => topic.name === name)!;

describe("the made-up map", () => {
  it("shows every way he can stand with a topic, and no more interests than he can have", () => {
    expect(new Set(topics.map(standingOf))).toEqual(new Set(STANDINGS));
    expect(topics.filter(({ status }) => status === "interest").length).toBeLessThanOrEqual(5);
    expect(topics.filter(({ hobby, status }) => hobby && status !== "interest")).toEqual([]);
  });

  it("is a story that could have happened: in order, nothing from a topic that isn't there yet, and nothing still to come", () => {
    const first = (name: string) => named(name).ratings[0]!.at;
    for (const { name, from, ratings, milestones, items, videos, hobby } of topics) {
      for (const times of [ratings.map(({ at }) => at), milestones.map(({ at }) => at), items.map(({ placedAt }) => placedAt), videos.map(({ upAt }) => upAt)]) {
        expect(times, name).toEqual([...times].sort((a, b) => a - b));
        for (const at of times) expect(at, name).toBeLessThanOrEqual(map.at);
      }
      if (from !== null) expect(first(from), name).toBeLessThan(first(name));
      for (const { other } of milestones) if (other !== undefined) expect(named(other), other).toBeDefined();
      if (hobby) expect(milestones.find(({ type }) => type === "hobby")?.at, name).toBe(hobby.since);
    }
    expect(topics.map(({ name }) => first(name))).toEqual(topics.map(({ name }) => first(name)).sort((a, b) => a - b));
  });

  it("ends with what he looks up on the made-up day itself", () => {
    const beat = MOCK_DAY.find((one) => one.who === "mando" && one.action === "research")!;
    const [rated, kept] = (beat.who === "mando" && beat.onFinish) as unknown as [{ topic: string; score: number; reason: string; about: string }, { words: string; kimi: string; instead: string }];
    const stars = named(rated.topic);
    expect(stars.ratings.at(-1)).toMatchObject({ score: rated.score, reason: rated.reason, about: rated.about });
    expect(stars.milestones.at(-1)).toMatchObject({ type: "kept", words: kept.words, kimi: kept.kimi, other: kept.instead });
    expect(named(kept.instead).status).toBe("dropped");
    // The evening before the page opens.
    const midnight = Date.parse(VISUALS.mock.firstMidnight);
    expect(stars.ratings.at(-1)!.at).toBe(midnight - (24 * 60 - clockMinutes(beat.at) - 45) * 60 * 1000);
  });
});
