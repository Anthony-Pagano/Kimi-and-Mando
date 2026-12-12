import { shotListSchema, type ShotList } from "@kimi-mando/shared";
import { describe, expect, test } from "vitest";
import { DIALS } from "../config/dials";
import { checkShotList, guessSeconds } from "./check-shot-list";

const says = (words: number): string => Array(words).fill("word").join(" ");
const shot = { pose: "vlog", angle: "medium", line: says(5) };
const list = (change: object = {}): ShotList => shotListSchema.parse({ title: "Hi", shots: [shot, shot, shot], caption: "hello #sydney", ...change });

describe("checkShotList", () => {
  test("nothing is wrong with a short list", () => {
    expect(checkShotList(list())).toBeNull();
  });

  test("a video has 1 to 12 shots", () => {
    expect(checkShotList(list({ shots: [] }))).toBe("The video has 0 shots; it needs 1 to 12.");
    expect(checkShotList(list({ shots: Array(12).fill(shot) }))).toBeNull();
    expect(checkShotList(list({ shots: Array(13).fill(shot) }))).toBe("The video has 13 shots; it needs 1 to 12.");
  });

  test("has to fit in 5 to 60 seconds, going by how much he says", () => {
    const { wordsPerSecond, pauseSeconds, silentShotSeconds } = DIALS.video.guess;
    const lasts = list({ shots: [{ ...shot, line: says(10) }, { ...shot, line: "" }] });
    expect(guessSeconds(lasts)).toBeCloseTo(10 / wordsPerSecond + pauseSeconds + silentShotSeconds);
    expect(checkShotList(list({ shots: Array(12).fill({ ...shot, line: says(11) }) }))).toBeNull(); // 59 seconds
    expect(checkShotList(list({ shots: Array(12).fill({ ...shot, line: says(12) }) }))).toBe("The video would be about 64 seconds long; the most is 60.");
    expect(checkShotList(list({ shots: [shot] }))).toBe("The video would be about 2 seconds long; the least is 5.");
    // Just outside, it never says "about 60; the most is 60".
    expect(checkShotList(list({ shots: [{ ...shot, line: says(11) }] }))).toBe("The video would be about 4 seconds long; the least is 5."); // 4.9
    expect(checkShotList(list({ shots: [...Array(8).fill({ ...shot, line: says(11) }), ...Array(4).fill({ ...shot, line: says(12) })] }))).toBe("The video would be about 61 seconds long; the most is 60."); // 60.4
  });

  test("the title and the words on screen have to fit", () => {
    expect(checkShotList(list({ title: "x".repeat(60) }))).toBeNull();
    expect(checkShotList(list({ title: "x".repeat(61) }))).toBe("The title is 61 characters; the most is 60.");
    expect(checkShotList(list({ shots: [shot, { ...shot, onScreen: "x".repeat(61) }] }))).toBe("The words on screen in shot 2 are 61 characters; the most is 60.");
  });

  test("the caption keeps to Instagram's limits", () => {
    expect(checkShotList(list({ caption: "x".repeat(2200) }))).toBeNull();
    expect(checkShotList(list({ caption: "x".repeat(2201) }))).toBe("The caption is 2201 characters; the most is 2200.");
    expect(checkShotList(list({ caption: "#a ".repeat(5) }))).toBeNull();
    expect(checkShotList(list({ caption: "#a ".repeat(6) }))).toBe("The caption has 6 hashtags; the most is 5.");
  });
});
