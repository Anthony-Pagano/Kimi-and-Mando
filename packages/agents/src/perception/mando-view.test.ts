import type { WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { EMPTY_MEMORY } from "../memory/short-term";
import { availableOptions, describeMandoView } from "./mando-view";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const fresh = () => createWorld(START);
const actions = (w: WorldState) => availableOptions(w).map((o) => o.action);

describe("availableOptions", () => {
  it("lists only what Mando can do right now", () => {
    expect(actions(fresh())).toContain("workShift");
    expect(actions(fresh())).not.toContain("postContent"); // nothing filmed yet
  });

  it("drops gaming when the controller is missing", () => {
    const w = fresh();
    expect(actions({ ...w, items: { ...w.items, controller: "hidden" } })).not.toContain("gamingMarathon");
  });

  it("gives each option its length range", () => {
    expect(availableOptions(fresh()).find((o) => o.action === "sleep")?.minutes).toEqual({ min: 360, max: 540 });
  });
});

describe("describeMandoView", () => {
  const view = (w: WorldState, rejection: string | null = null) => describeMandoView(w, EMPTY_MEMORY, rejection, "words");

  it("has every section", () => {
    const text = view(fresh());
    for (const heading of [
      "## Now",
      "## How you feel",
      "## Around you",
      "## What you did recently",
      "## What you thought recently",
      "## What you can do now",
    ]) {
      expect(text).toContain(heading);
    }
  });

  it("shows needs as words, not numbers", () => {
    expect(view(fresh())).not.toMatch(/\d+\/100/);
  });

  it("never mentions fortune, luck or points, whatever the fortune", () => {
    const text = view({ ...fresh(), fortune: 0.1 });
    expect(text).not.toMatch(/fortune|luck|points/i);
  });

  it("shows why his last choice didn't work", () => {
    const text = view(fresh(), "The controller isn't in the living area.");
    expect(text).toContain("## Your last choice didn't work");
    expect(text).toContain("The controller isn't in the living area.");
  });

  it("never says an item was hidden: he just can't find it", () => {
    const w = fresh();
    const text = view({ ...w, items: { controller: "hidden", phone: "hidden" } });
    expect(text).not.toMatch(/hidden/i);
    expect(text).toContain("can't find it");
  });

  it("shows choosable lengths as a range, in steps of a tick", () => {
    expect(view(fresh())).toContain("sleep (choose 360 to 540 min, in steps of 5)");
    expect(view(fresh())).toContain("workShift (240 min)");
  });
});
