import { describe, expect, it } from "vitest";
import { DIALS } from "@kimi-mando/sim";
import { parseServerArgs } from "./args";

describe("parseServerArgs", () => {
  it("has defaults: carry on the saved game, at its own speed, on the usual port, with the real AI", () => {
    expect(parseServerArgs([])).toEqual({ fresh: false, speed: null, seed: null, port: 8787, scripted: false, controls: false, stepMs: DIALS.time.fastForwardMsPerTick });
  });

  it("reads every option", () => {
    expect(parseServerArgs(["--new", "--speed", "fastForward", "--seed", "42", "--port", "9000", "--scripted", "--controls", "--step-ms", "250"])).toEqual({
      fresh: true,
      speed: "fastForward",
      seed: 42,
      port: 9000,
      scripted: true,
      controls: true,
      stepMs: 250,
    });
  });

  it("explains a bad value instead of guessing", () => {
    expect(() => parseServerArgs(["--speed", "warp"])).toThrow(/--speed.*paused, realTime, fastForward/);
    expect(() => parseServerArgs(["--seed", "-1"])).toThrow(/--seed/);
    expect(() => parseServerArgs(["--port", "99999"])).toThrow(/--port/);
    expect(() => parseServerArgs(["--speed"])).toThrow(/--speed/);
    expect(() => parseServerArgs(["--fast"])).toThrow(/Unknown option --fast/);
  });
});
