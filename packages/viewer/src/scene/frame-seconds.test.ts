import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { frameSeconds } from "./frame-seconds";

const longest = VISUALS.characters.maxFrameSeconds;

describe("how much time a frame may add", () => {
  it("passes an ordinary frame through", () => {
    expect(frameSeconds(1 / 60, VISUALS)).toBe(1 / 60);
  });

  it("caps a long pause, such as a hidden tab", () => {
    expect(frameSeconds(30, VISUALS)).toBe(longest);
  });

  it("never runs time backwards: the first frame can be stamped before the clock started", () => {
    // Measured on a slow start: the first step was -3.2 s, and it threw Kimi
    // out of the world.
    expect(frameSeconds(-3.2, VISUALS)).toBe(0);
  });
});
