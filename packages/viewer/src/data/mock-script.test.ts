import { kimiResponseSchema, mandoResponseSchema } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import {
  clockMinutes,
  MOCK_DAY,
  MOCK_DAY_STARTS_AT,
  mockStartState,
  type MandoBeat,
} from "./mock-script";

const DAY_MINUTES = 24 * 60;
const mandoBeats = MOCK_DAY.filter((beat): beat is MandoBeat => beat.who === "mando");

describe("clockMinutes", () => {
  it("turns a clock time into minutes after midnight", () => {
    expect(clockMinutes("00:00")).toBe(0);
    expect(clockMinutes("07:30")).toBe(450);
    expect(clockMinutes("22:05")).toBe(1325);
  });
});

describe("MOCK_DAY", () => {
  it("only has thoughts and speech the real agents could send", () => {
    // The shared Zod schemas are what every real AI reply must pass, so the
    // mock can't drift into a shape the real feed would never have.
    for (const beat of MOCK_DAY) {
      const reply =
        beat.who === "mando"
          ? mandoResponseSchema.safeParse({
              thought: beat.thought,
              speech: beat.speech,
              action: beat.action,
              minutes: beat.minutes,
            })
          : kimiResponseSchema.safeParse({
              thought: beat.thought,
              speech: beat.speech,
              action: beat.action,
            });
      expect(reply.success, `${beat.at} ${beat.who} ${beat.action}`).toBe(true);
    }
  });

  it("lists its beats in time order, after the day starts", () => {
    let previous = clockMinutes(MOCK_DAY_STARTS_AT);
    for (const beat of MOCK_DAY) {
      expect(clockMinutes(beat.at), beat.at).toBeGreaterThan(previous);
      previous = clockMinutes(beat.at);
    }
    expect(previous).toBeLessThan(DAY_MINUTES);
  });

  it("never starts one of Mando's actions before the last one ends", () => {
    for (let i = 1; i < mandoBeats.length; i++) {
      const before = mandoBeats[i - 1]!;
      const beat = mandoBeats[i]!;
      expect(clockMinutes(beat.at), `${beat.at} ${beat.action}`).toBeGreaterThanOrEqual(
        clockMinutes(before.at) + before.minutes,
      );
    }
  });

  it("puts him to bed at the end, waking before his first action of the next day", () => {
    const last = mandoBeats.at(-1)!;
    const first = mandoBeats[0]!;
    expect(last.action).toBe("sleep");
    const wakes = clockMinutes(last.at) + last.minutes - DAY_MINUTES;
    expect(wakes).toBeGreaterThan(clockMinutes(MOCK_DAY_STARTS_AT));
    expect(wakes).toBeLessThanOrEqual(clockMinutes(first.at));
  });

  it("gives Kimi a length for every action except the silent wait", () => {
    for (const beat of MOCK_DAY) {
      if (beat.who !== "kimi") continue;
      if (beat.action === "wait") {
        expect(beat.minutes).toBe(0);
        expect(beat.speech).toBe("");
      } else {
        expect(beat.minutes, `${beat.at} ${beat.action}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("mockStartState", () => {
  const midnight = Date.parse("2026-12-09T00:00:00+11:00");
  const state = mockStartState(midnight);
  const last = mandoBeats.at(-1)!;

  it("starts at the script's start time", () => {
    expect(state.time).toBe(midnight + clockMinutes(MOCK_DAY_STARTS_AT) * 60_000);
  });

  it("has Mando asleep in the bedroom, in the same sleep the day ends with", () => {
    expect(state.mando.location).toBe("bedroom");
    expect(state.mando.activity?.action).toBe("sleep");
    const startedAt = midnight + (clockMinutes(last.at) - DAY_MINUTES) * 60_000;
    expect(state.mando.activity?.startedAt).toBe(startedAt);
    expect(state.mando.activity?.endsAt).toBe(startedAt + last.minutes * 60_000);
  });
});
