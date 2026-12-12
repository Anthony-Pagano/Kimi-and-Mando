import { shotListSchema, type ShotList } from "@kimi-mando/shared";
import { describe, expect, test } from "vitest";
import { checkShotList } from "./check-shot-list";

const shot = { pose: "vlog", angle: "medium", line: "Hi." };
const list = (change: object = {}): ShotList => shotListSchema.parse({ title: "Hi", shots: [shot], caption: "hello #sydney", ...change });

describe("checkShotList", () => {
  test("nothing is wrong with a short list", () => {
    expect(checkShotList(list())).toBeNull();
  });

  test("a video has 1 to 12 shots", () => {
    expect(checkShotList(list({ shots: [] }))).toBe("The video has 0 shots; it needs 1 to 12.");
    expect(checkShotList(list({ shots: Array(12).fill(shot) }))).toBeNull();
    expect(checkShotList(list({ shots: Array(13).fill(shot) }))).toBe("The video has 13 shots; it needs 1 to 12.");
  });

  test("the title and the words on screen have to fit", () => {
    expect(checkShotList(list({ title: "x".repeat(60) }))).toBeNull();
    expect(checkShotList(list({ title: "x".repeat(61) }))).toBe("The title is 61 characters; the most is 60.");
    expect(checkShotList(list({ shots: [shot, { ...shot, onScreen: "x".repeat(61) }] }))).toBe("The words on screen in shot 2 are 61 characters; the most is 60.");
  });

  test("the caption keeps to Instagram's limits", () => {
    expect(checkShotList(list({ caption: "x".repeat(2200) }))).toBeNull();
    expect(checkShotList(list({ caption: "x".repeat(2201) }))).toBe("The caption is 2201 characters; the most is 2200.");
    expect(checkShotList(list({ caption: "#a ".repeat(30) }))).toBeNull();
    expect(checkShotList(list({ caption: "#a ".repeat(31) }))).toBe("The caption has 31 hashtags; the most is 30.");
  });
});
