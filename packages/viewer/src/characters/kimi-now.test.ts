// What Kimi's help leaves in the room, and which part of an action she's at:
// decided from the world and the time, with nothing drawn.

import type { KimiHelp, WorldState } from "@kimi-mando/shared";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { flickerAt, hopAt, stageFor, thingsLeft } from "./kimi-now";

const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const NONE: KimiHelp = { note: null, plan: null, contentIdea: null, cameraSetUp: false, workStuffLaidOut: false };
const left = (help: Partial<KimiHelp>, time = start.time): string[] => {
  const world: WorldState = { ...start, time, help: { ...NONE, ...help } };
  return thingsLeft(world, VISUALS);
};

describe("what her help leaves in the room", () => {
  it("is there exactly while the state says so", () => {
    expect(left({})).toEqual([]);
    expect(left({ note: "Eat something." })).toEqual(["noteCard"]);
    expect(left({ contentIdea: "A sloth reviews fast food." })).toEqual(["ideaSquare"]);
  });

  it("keeps her plan on the desk for the Sydney day she made it, and no longer", () => {
    const plan = { text: "Shift, then film.", madeAt: Date.parse("2026-12-09T23:30:00+11:00") };
    expect(left({ plan }, Date.parse("2026-12-09T23:55:00+11:00"))).toEqual(["planSheet"]);
    expect(left({ plan }, Date.parse("2026-12-10T00:05:00+11:00"))).toEqual([]);
    // The same day in Sydney, though already another one by London's clock.
    const early = { text: "Rest.", madeAt: Date.parse("2026-12-10T09:00:00+11:00") };
    expect(left({ plan: early }, Date.parse("2026-12-10T12:00:00+11:00"))).toEqual(["planSheet"]);
  });
});

describe("the part of her action the time falls in", () => {
  const { stages } = VISUALS.characters.kimi.looks.prepareContentIdea;
  const activity = { action: "prepareContentIdea", startedAt: 0, endsAt: 100, words: "" } as const;

  it("is the last one that has begun", () => {
    expect(stageFor(stages, activity, 0, VISUALS)).toBe(0);
    expect(stageFor(stages, activity, 59, VISUALS)).toBe(0);
    expect(stageFor(stages, activity, 61, VISUALS)).toBe(1);
    expect(stageFor(stages, activity, 500, VISUALS)).toBe(stages.length - 1);
  });

  it("starts every look at 0, in order", () => {
    for (const [action, look] of Object.entries(VISUALS.characters.kimi.looks)) {
      const starts = look.stages.map((stage) => stage.from);
      expect(starts[0], action).toBe(0);
      expect([...starts].sort((a, b) => a - b), action).toEqual(starts);
      expect(starts.at(-1), action).toBeLessThan(1);
    }
  });
});

describe("her little movements about a place", () => {
  const { hop, flicker } = VISUALS.characters.kimi;

  it("hop from point to point, stopping at each, and round again", () => {
    const hops = [[0, 0, 0], [1, 0, 0], [0, 1, 0]] as const;
    const each = hop.stays + hop.moves;
    const at = (seconds: number): number[] => hopAt(hops, seconds, VISUALS, new Vector3()).toArray();
    for (let index = 0; index < 6; index++) {
      for (const into of [0, hop.stays]) expect(new Vector3(...at(index * each + into)).distanceTo(new Vector3(...hops[index % 3]!)), `${index}`).toBeLessThan(1e-9);
    }
    expect(at(hop.stays + hop.moves / 2)[0]).toBeCloseTo(0.5);
  });

  it("flicker the ring light on, off and on, and then for good", () => {
    expect(flickerAt(0, VISUALS)).toBe(false);
    expect(flickerAt((flicker[0]! + flicker[1]!) / 2, VISUALS)).toBe(true);
    expect(flickerAt((flicker[1]! + flicker[2]!) / 2, VISUALS)).toBe(false);
    expect(flickerAt(flicker.at(-1)! + 0.1, VISUALS)).toBe(true);
    expect(flickerAt(1000, VISUALS)).toBe(true);
  });
});
