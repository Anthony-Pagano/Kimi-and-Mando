import { DIALS } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { captionEnd, withEnd } from "./caption";

const END = captionEnd("https://kimi-and-mando.fly.dev/");

describe("the line under every caption", () => {
  it("names the site by its address, without https or a slash", () => {
    expect(END).toContain("kimi-and-mando.fly.dev");
    expect(END).not.toMatch(/https|\.dev\//);
    expect(END).not.toMatch(/[#@]/); // no hashtags or tags: his own count towards Instagram's limits
  });

  it("comes after his own words, on a line of its own", () => {
    expect(withEnd("Two stars. #fridge", END)).toBe(`Two stars. #fridge\n\n${END}`);
    expect(withEnd("  ", END)).toBe(END);
    expect(withEnd("Two stars.", "")).toBe("Two stars.");
  });

  it("never takes it past Instagram's limit: his words are cut short instead", () => {
    const max = DIALS.video.captionMaxChars;
    const long = withEnd("word ".repeat(max), END);
    expect(long.length).toBeLessThanOrEqual(max);
    expect(long.endsWith(END)).toBe(true);
    expect(long).toMatch(/ word…\n\n/);
    expect(withEnd("x".repeat(max), END)).toMatch(/^x+…\n\n/); // one long word is cut where it has to be
  });
});
