import { describe, expect, it } from "vitest";
import { DIALS } from "@kimi-mando/sim";
import { parseServerArgs } from "./args";
import { SERVER_SETTINGS } from "./settings";

describe("parseServerArgs", () => {
  it("has defaults: carry on the saved game, at its own speed, on the usual port, with the real AI", () => {
    expect(parseServerArgs([])).toEqual({ fresh: false, speed: null, seed: null, port: 8787, data: "data", scripted: false, videos: false, controls: false, open: false, dollarsPerDay: SERVER_SETTINGS.dollarsPerDay, stepMs: DIALS.time.fastForwardMsPerTick });
  });

  it("reads every option", () => {
    expect(parseServerArgs(["--new", "--speed", "fastForward", "--seed", "42", "--port", "9000", "--data", "trial", "--scripted", "--videos", "--controls", "--dollars-a-day", "1.5", "--step-ms", "250"])).toEqual({
      fresh: true,
      speed: "fastForward",
      seed: 42,
      port: 9000,
      data: "trial",
      scripted: true,
      videos: true,
      controls: true,
      open: false,
      dollarsPerDay: 1.5,
      stepMs: 250,
    });
  });

  it("opens to other computers only when asked, and never together with the speed controls", () => {
    expect(parseServerArgs(["--open"])).toMatchObject({ open: true, controls: false });
    for (const both of [["--open", "--controls"], ["--controls", "--open"]]) expect(() => parseServerArgs(both)).toThrow(/--open.*--controls/);
  });

  it("explains a bad value instead of guessing", () => {
    expect(() => parseServerArgs(["--speed", "warp"])).toThrow(/--speed.*paused, realTime, fastForward/);
    expect(() => parseServerArgs(["--seed", "-1"])).toThrow(/--seed/);
    expect(() => parseServerArgs(["--port", "99999"])).toThrow(/--port/);
    for (const bad of ["-1", "lots", "", "Infinity", "1000"]) expect(() => parseServerArgs(["--dollars-a-day", bad])).toThrow(/--dollars-a-day/);
    expect(() => parseServerArgs(["--dollars-a-day"])).toThrow(/--dollars-a-day/);
    expect(() => parseServerArgs(["--data"])).toThrow(/--data/);
    expect(() => parseServerArgs(["--data", "--new"])).toThrow(/--data/);
    expect(() => parseServerArgs(["--speed"])).toThrow(/--speed/);
    expect(() => parseServerArgs(["--fast"])).toThrow(/Unknown option --fast/);
  });
});
