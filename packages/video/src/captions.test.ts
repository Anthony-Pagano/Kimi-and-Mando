import { describe, expect, test } from "vitest";
import { captionsFor } from "./captions";

describe("captionsFor", () => {
  test("shows a few words at a time, one after the other, for as long as he talks", () => {
    const captions = captionsFor("Turns out rent is every week and nobody told me", 0.2, 3.2);
    expect(captions.map((caption) => caption.text).join(" ")).toBe("Turns out rent is every week and nobody told me");
    expect(captions.every((caption) => caption.text.split(" ").length <= 5)).toBe(true);
    expect(captions[0]!.from).toBeCloseTo(0.2);
    expect(captions.at(-1)!.to).toBeCloseTo(3.2);
    captions.slice(1).forEach((caption, i) => expect(caption.from).toBe(captions[i]!.to));
  });

  test("shares the words out, so no caption is left with one lonely word", () => {
    expect(captionsFor("Turns out rent is every week.", 0, 2).map((caption) => caption.text)).toEqual(["Turns out rent", "is every week."]);
  });

  test("shows nothing when he says nothing", () => {
    expect(captionsFor("", 0, 2)).toEqual([]);
  });

  test("splits a word too long for the screen without losing any of it", () => {
    const word = "a".repeat(60);
    const captions = captionsFor(word, 0, 2);
    expect(captions.length).toBeGreaterThan(1);
    expect(captions.every((caption) => caption.text.length <= 28)).toBe(true);
    expect(captions.map((caption) => caption.text).join("")).toBe(word);
  });

  test("never cuts an emoji in two", () => {
    const word = "😂".repeat(40);
    const captions = captionsFor(word, 0, 2);
    expect(captions.length).toBeGreaterThan(1);
    expect(captions.every((caption) => /^(😂)+$/u.test(caption.text))).toBe(true);
    expect(captions.map((caption) => caption.text).join("")).toBe(word);
  });
});
