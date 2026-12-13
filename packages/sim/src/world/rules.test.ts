import type { Activity, MandoActionName, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { DIALS } from "../config/dials";
import { createWorld } from "./create-world";
import { ruleBreaks as allBreaks } from "./rules";
import { aDraft, withDrafts } from "../test-helpers/videos";

const START = Date.parse("2026-12-15T21:00:00Z");
const fresh = () => createWorld(START);
/** Just the sentences, for the tests that check what each break says. */
const ruleBreaks = (w: WorldState) => allBreaks(w).map((b) => b.detail);
const doing = (w: WorldState, action: MandoActionName): WorldState => {
  const activity: Activity = { action, startedAt: START, endsAt: START + 3_600_000 };
  return { ...w, mando: { ...w.mando, activity } };
};

describe("ruleBreaks", () => {
  it("a new world breaks no rules", () => {
    expect(ruleBreaks(fresh())).toEqual([]);
  });

  it("needs and mess stay within 0 to 100", () => {
    const w = fresh();
    expect(ruleBreaks({ ...w, mando: { ...w.mando, needs: { ...w.mando.needs, hunger: 101 } } })).toEqual(["Mando's hunger is 101, outside 0 to 100."]);
    expect(ruleBreaks({ ...w, apartment: { ...w.apartment, mess: -1 } })).toEqual(["The mess is -1, outside 0 to 100."]);
  });

  it("coins never go below 0", () => {
    expect(ruleBreaks({ ...fresh(), coins: -5 })).toEqual(["Mando has -5 coins."]);
  });

  it("Kimi never has negative points, or more than her weekly budget", () => {
    expect(ruleBreaks({ ...fresh(), kimi: { points: -1, activity: null } })).toEqual(["Kimi has -1 points."]);
    expect(ruleBreaks({ ...fresh(), kimi: { points: 51, activity: null } })).toEqual(["Kimi has 51 points, more than her weekly budget of 50."]);
  });

  it("the fridge adds up", () => {
    const fridge = (meals: number, preppedMeals: number) => ({ ...fresh(), apartment: { ...fresh().apartment, fridge: { meals, preppedMeals } } });
    expect(ruleBreaks(fridge(0, 1))).toEqual(["The fridge has 1 prepped meals but only 0 meals."]);
    const over = DIALS.apartment.fridge.capacityMeals + 1;
    expect(ruleBreaks(fridge(over, 0))).toEqual([`The fridge has ${over} meals, more than it holds.`]);
  });

  it("he never has more drafts than he can keep", () => {
    const { maxDrafts } = DIALS.video;
    const drafts = Array.from({ length: maxDrafts + 1 }, (_, i) => aDraft(i));
    expect(ruleBreaks(withDrafts(fresh(), ...drafts))).toEqual([`Mando has ${maxDrafts + 1} videos to post or on their way up, more than ${maxDrafts}.`]);
    expect(ruleBreaks(withDrafts(fresh(), ...drafts.slice(1)))).toEqual([]);
  });

  it("the video he's editing is one of his drafts", () => {
    const one = withDrafts(fresh(), aDraft(1));
    const editing = (filmedAt: number) => ({ ...one, content: { ...one.content, editing: { filmedAt, since: START } } });
    expect(ruleBreaks(editing(1))).toEqual([]);
    expect(ruleBreaks(editing(2))).toEqual(["Mando is editing a video he doesn't have."]);
  });

  it("no gaming without the controller, no phone actions without the phone", () => {
    const hidden = { ...fresh(), items: { controller: "hidden" as const, phone: "hidden" as const } };
    expect(ruleBreaks(doing(hidden, "gamingMarathon"))).toEqual(["Mando is gaming but the controller is hidden."]);
    expect(ruleBreaks(doing(hidden, "scrollPhone"))).toEqual(["Mando is using his phone (scrollPhone) but doesn't have it."]);
  });

  it("a break keeps the same rule while its numbers change, so a run can report it once", () => {
    const hunger = (value: number) => allBreaks({ ...fresh(), mando: { ...fresh().mando, needs: { ...fresh().mando.needs, hunger: value } } });
    expect(hunger(101)[0]?.rule).toBeDefined();
    expect(hunger(101)[0]?.rule).toBe(hunger(102.5)[0]?.rule);
    expect(hunger(101)[0]?.rule).not.toContain("101");
  });

  it("a number that isn't a number breaks the rules too", () => {
    expect(ruleBreaks({ ...fresh(), coins: Number.NaN })).toHaveLength(1);
    expect(ruleBreaks({ ...fresh(), mando: { ...fresh().mando, needs: { ...fresh().mando.needs, energy: Number.NaN } } })).toHaveLength(1);
    expect(ruleBreaks({ ...fresh(), apartment: { ...fresh().apartment, mess: Number.NaN } })).toHaveLength(1);
    expect(ruleBreaks({ ...fresh(), kimi: { points: Number.NaN, activity: null } })).toHaveLength(1);
  });

  it("positive luck never passes the weekly cap", () => {
    const w = fresh();
    expect(ruleBreaks({ ...w, luck: { ...w.luck, positiveThisWeek: 61 } })).toEqual(["Positive luck this week is 61, above the cap of 60."]);
    expect(ruleBreaks({ ...w, luck: { ...w.luck, positiveThisWeek: 60 } })).toEqual([]);
  });

  it("he's only away for something that happens outside", () => {
    const away = (w: WorldState): WorldState => ({ ...w, mando: { ...w.mando, location: "away" } });
    expect(ruleBreaks(away(fresh()))).toEqual(["Mando is away but not doing anything that happens outside."]);
    expect(ruleBreaks(away(doing(fresh(), "watchTv")))).toEqual(["Mando is away but not doing anything that happens outside."]);
    for (const action of ["workShift", "groceryRun", "beachTrip", "shoppingSpree", "arcadeTrip"] as const) {
      expect(ruleBreaks(away(doing(fresh(), action))), action).toEqual([]);
    }
  });
});
