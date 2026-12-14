import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { dayWords, levelWords, MILESTONE_MARKS, milestoneWords, scoreWords, storyOf, videoWords } from "./interest-words";
import { DAY, NOW, topic } from "./test-interests";

const ZONE = VISUALS.history.timeZone;

describe("the words on the map", () => {
  it("says what happened to a topic, with the other one if there is one", () => {
    const words = (type: Parameters<typeof milestoneWords>[0]["type"], more = {}) => milestoneWords({ at: NOW, type, ...more });
    expect(words("kept")).toBe("He took it up");
    expect(words("kept", { other: "bread" })).toBe("He took it up, and gave up bread for it");
    expect(words("passed")).toBe("He could have kept it, and didn't");
    expect(words("dropped", { other: "stars" })).toBe("He gave it up for stars");
    expect(words("dropped")).toBe("He gave it up");
    expect(words("faded")).toBe("He lost interest");
    expect(words("hobby")).toBe("It became a hobby");
    expect(words("levelUp", { level: 3 })).toBe("Up to level 3");
    expect(words("levelDown", { level: 2 })).toBe("Back down to level 2");
    // Each has a mark of its own, for the chart.
    expect(new Set(Object.values(MILESTONE_MARKS).map(({ sign }) => sign)).size).toBe(7);
  });

  it("still says something about a kind newer than this page", () => {
    expect(milestoneWords({ at: NOW, type: "wonPrize" as "kept" })).toBe("Won prize");
  });

  it("gives the day in Sydney, and the year only if it's another", () => {
    expect(dayWords(NOW, NOW, ZONE)).toBe("9 Dec");
    // 23:30 in London is already the next day in Sydney.
    expect(dayWords(Date.parse("2026-12-08T23:30:00Z"), NOW, ZONE)).toBe("9 Dec");
    expect(dayWords(NOW - 365 * DAY, NOW, ZONE)).toBe("9 Dec 2025");
  });

  it("rounds a score that has faded a little", () => {
    expect(scoreWords(8)).toBe("8");
    expect(scoreWords(7.2708)).toBe("7.3");
  });

  it("says the points to the next level, and nothing more at the last", () => {
    const hobby = { since: NOW, level: 2, levelName: "Hobbyist", points: 95, nextAt: 180 };
    expect(levelWords(hobby)).toBe("95 points, 85 to level 3");
    expect(levelWords({ ...hobby, points: 1, nextAt: 60, level: 1 })).toBe("1 point, 59 to level 2");
    expect(levelWords({ ...hobby, points: 950, level: 5, nextAt: null })).toBe("950 points. There's nothing above it");
    // Never "0 to go" with the level not reached yet.
    expect(levelWords({ ...hobby, points: 179.7 })).toBe("179 points, 1 to level 3");
  });

  it("says how a video did, as far as it's known", () => {
    const video = { title: "Click", upAt: NOW, likes: 12, result: "decent" as const };
    expect(videoWords(video)).toBe("12 likes · decent");
    expect(videoWords({ ...video, likes: 1, result: null })).toBe("1 like");
    expect(videoWords({ ...video, likes: null, result: null })).toBe("no likes counted yet");
    expect(videoWords({ ...video, likes: 0, result: "dead" })).toBe("0 likes · dead");
  });
});

describe("a topic's story", () => {
  it("is everything that happened, oldest first, and what he made of it before what came of that", () => {
    const at = (days: number) => NOW - days * DAY;
    const story = storyOf(
      topic("stars", {
        ratings: [{ at: at(3), score: 8, reason: "a" }, { at: at(1), score: 9, reason: "b" }],
        milestones: [{ at: at(3), type: "kept" }, { at: at(2), type: "levelUp", level: 2 }],
      }),
    );
    expect(story.map((part) => (part.kind === "rating" ? part.rating.score : part.milestone.type))).toEqual([8, "kept", "levelUp", 9]);
  });
});
