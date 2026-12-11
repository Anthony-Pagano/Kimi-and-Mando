import type { WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { EMPTY_MEMORY } from "../memory/short-term";
import { availableOptions, mandoPromptValues } from "./mando-view";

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

describe("mandoPromptValues", () => {
  const values = (w: WorldState, rejection: string | null = null) => mandoPromptValues(w, EMPTY_MEMORY, rejection, "words");
  const allText = (w: WorldState, rejection: string | null = null) => Object.values(values(w, rejection)).join("\n");

  it("fills the basics from the world", () => {
    const v = values(fresh());
    expect(v.day).toBe("Wed 16 Dec");
    expect(v.time).toBe("08:00");
    expect(v.rent).toBe("100");
    expect(v.money).toBe("30");
    expect(v.location).toBe("bedroom");
    expect(v.time_until_rent).toBe("4 days and 16 hours");
  });

  it("shows needs as words, not numbers", () => {
    expect(values(fresh()).needs_as_feelings).toContain("not hungry");
    expect(allText(fresh())).not.toMatch(/\d+\/100/);
  });

  it("never mentions fortune, luck or points, whatever the fortune", () => {
    expect(allText({ ...fresh(), fortune: 0.1 })).not.toMatch(/fortune|luck|points/i);
  });

  it("shows why his last choice didn't work", () => {
    expect(values(fresh(), "The controller isn't in the living area.").perception).toContain(
      "The controller isn't in the living area.",
    );
  });

  it("never says an item was hidden: he just can't find it", () => {
    const w = fresh();
    const text = allText({ ...w, items: { controller: "hidden", phone: "hidden" } });
    expect(text).not.toMatch(/hidden/i);
    expect(text).toContain("can't find it");
  });

  it("shows choosable lengths as a range, in steps of a tick", () => {
    const actionsText = values(fresh()).available_actions;
    expect(actionsText).toContain("sleep (choose 360 to 540 minutes, in steps of 5)");
    expect(actionsText).toContain("workShift (240 minutes)");
  });

  it("has nothing in long-term memory yet", () => {
    expect(values(fresh()).long_term_memories).toBe("- nothing yet");
  });
});
