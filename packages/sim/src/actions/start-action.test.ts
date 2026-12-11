import type { ActionRequest, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { createWorld } from "../world/create-world";
import { startAction } from "./start-action";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const HOUR = 3_600_000;

/** Starts an action and fails the test if it was rejected. */
function started(world: WorldState, request: ActionRequest): WorldState {
  const result = startAction(world, request);
  if (!result.ok) throw new Error(`Rejected: ${result.reason}`);
  return result.world;
}

describe("startAction", () => {
  it("a shift records the activity and takes Mando away, paying him only at the end", () => {
    const w = createWorld(START);
    const result = startAction(w, { action: "workShift" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.world.mando.activity).toEqual({ action: "workShift", startedAt: START, endsAt: START + 4 * HOUR });
    expect(result.world.mando.location).toBe("away");
    expect(result.world.coins).toBe(w.coins);
    expect(result.event).toEqual({ type: "actionStarted", at: START, action: "workShift", minutes: 240 });
  });

  it("takeout is paid for at the start", () => {
    const w = createWorld(START);
    expect(started(w, { action: "orderTakeout" }).coins).toBe(w.coins - 15);
  });

  it("eating takes a meal at the start and moves him to the kitchen", () => {
    const w = createWorld(START);
    const after = started(w, { action: "eatFromFridge" });
    expect(after.apartment.fridge.meals).toBe(w.apartment.fridge.meals - 1);
    expect(after.mando.location).toBe("kitchen");
  });

  it("filming stays in the living area, but goes to the bedroom from the bathroom", () => {
    const w = createWorld(START);
    const inLiving = { ...w, mando: { ...w.mando, location: "livingArea" as const } };
    const inBathroom = { ...w, mando: { ...w.mando, location: "bathroom" as const } };
    expect(started(inLiving, { action: "filmContent" }).mando.location).toBe("livingArea");
    expect(started(inBathroom, { action: "filmContent" }).mando.location).toBe("bedroom");
  });

  it("a rejected request gives the reason and no world", () => {
    const result = startAction(createWorld(START), { action: "sleep" });
    expect(result).toEqual({ ok: false, reason: expect.any(String) });
  });

  it("doesn't change the world it was given", () => {
    const w = createWorld(START);
    const copy = structuredClone(w);
    startAction(w, { action: "orderTakeout" });
    expect(w).toEqual(copy);
  });
});
