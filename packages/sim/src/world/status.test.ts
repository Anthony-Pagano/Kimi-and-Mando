import type { Activity, MandoActionName, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { createWorld } from "./create-world";
import { isAsleep } from "./status";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney

/** A fresh world where Mando is in the middle of `action`. */
function doing(action: MandoActionName): WorldState {
  const w = createWorld(START);
  const activity: Activity = { action, startedAt: START, endsAt: START + 60 * 60_000 };
  return { ...w, mando: { ...w.mando, activity } };
}

describe("isAsleep", () => {
  it("is false when Mando is idle", () => {
    expect(isAsleep(createWorld(START))).toBe(false);
  });

  it("is true during sleep and naps", () => {
    expect(isAsleep(doing("sleep"))).toBe(true);
    expect(isAsleep(doing("nap"))).toBe(true);
  });

  it("is false during a shift", () => {
    expect(isAsleep(doing("workShift"))).toBe(false);
  });
});
