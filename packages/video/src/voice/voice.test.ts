import { describe, expect, test } from "vitest";
import { speakable } from "./voice";

describe("speakable", () => {
  test("turns typed marks into ones the voice knows, and drops emoji", () => {
    expect(speakable("So… “funny” story 😂")).toBe('So... "funny" story');
    expect(speakable("Yeah nah, I’m good 👍🏽 mate")).toBe("Yeah nah, I'm good mate");
  });

  test("leaves nothing of a line with no words in it", () => {
    expect(speakable("😂😂")).toBe("");
    expect(speakable("...!")).toBe("");
  });

  test("says a hashtag as its word", () => {
    expect(speakable("#sydney is #1")).toBe("sydney is 1");
  });

  test("keeps numbers, money and accents", () => {
    expect(speakable("Rent's $100 at the café")).toBe("Rent's $100 at the café");
  });
});
