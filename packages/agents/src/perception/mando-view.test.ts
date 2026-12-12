import type { WorldState } from "@kimi-mando/shared";
import { actionPrice, createWorld, DIALS, sydneyDate } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { EMPTY_LONG_TERM, rememberReflection } from "../memory/long-term";
import { EMPTY_MEMORY } from "../memory/short-term";
import { availableOptions, mandoPromptValues } from "./mando-view";
import type { Situation } from "./situation";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const fresh = () => createWorld(START);
const actions = (w: WorldState) => availableOptions(w).map((o) => o.action);
/** He's worked as many shifts today as the shop gives. */
const shiftsDone = (): WorldState => {
  const w = fresh();
  return { ...w, mando: { ...w.mando, shiftsToday: { date: sydneyDate(START), count: DIALS.economy.maxShiftsPerDay } } };
};

describe("availableOptions", () => {
  it("lists only what Mando can do right now", () => {
    expect(actions(fresh())).toContain("workShift");
    expect(actions(fresh())).not.toContain("postContent"); // nothing filmed yet
  });

  it("drops gaming when the controller is missing", () => {
    const w = fresh();
    expect(actions({ ...w, items: { ...w.items, controller: "hidden" } })).not.toContain("gamingMarathon");
  });

  it("drops the shift once the shop has none left today, but keeps the late-night grind", () => {
    expect(actions(shiftsDone())).not.toContain("workShift");
    expect(actions(shiftsDone())).toContain("lateNightGrind");
  });

  it("offers the outings he can pay for: the beach is free, the arcade costs 6 coins and shopping 10", () => {
    const outings = (coins: number) => actions({ ...fresh(), coins }).filter((a) => ["beachTrip", "shoppingSpree", "arcadeTrip"].includes(a));
    expect(outings(10)).toEqual(["beachTrip", "shoppingSpree", "arcadeTrip"]);
    expect(outings(9)).toEqual(["beachTrip", "arcadeTrip"]);
    expect(outings(5)).toEqual(["beachTrip"]);
  });

  it("offers no outing at night, and the pizza shop and the groceries as ever", () => {
    const night = actions({ ...fresh(), time: START + 14 * 3_600_000 }); // Wed 22:00
    for (const outing of ["beachTrip", "shoppingSpree", "arcadeTrip"]) expect(night).not.toContain(outing);
    for (const open of ["workShift", "groceryRun"]) expect(night).toContain(open);
  });

  it("gives each option its length range", () => {
    expect(availableOptions(fresh()).find((o) => o.action === "sleep")?.minutes).toEqual({ min: 360, max: 540 });
  });
});

describe("mandoPromptValues", () => {
  const quiet: Situation = { heard: null, talkAllowed: true, lastRejection: null };
  const values = (w: WorldState, rejection: string | null = null) =>
    mandoPromptValues(w, EMPTY_MEMORY, EMPTY_LONG_TERM, { ...quiet, lastRejection: rejection }, "words");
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

  it("tells him the shop has no more shifts today, only once he's worked them", () => {
    expect(values(shiftsDone()).perception).toContain("The pizza shop has no more shifts for you today.");
    expect(values(fresh()).perception).not.toContain("no more shifts");
  });

  it("shows the scoreboard", () => {
    expect(values(fresh()).perception).toContain("Weeks you've made rent: 0. Times evicted: 0.");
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
    expect(actionsText).toContain("beachTrip (choose 60 to 120 minutes, in steps of 5)");
    expect(actionsText).toContain("arcadeTrip (choose 60 to 120 minutes, in steps of 5, you pay 6 coins, snack included)");
    expect(actionsText).toContain("shoppingSpree (60 minutes, you pay 10 coins, lunch included)");
  });

  it("says what an action costs him, at the price he'd pay, and only for one that costs something", () => {
    const lines = values(fresh()).available_actions.split("\n");
    expect(lines).toContain("- groceryRun (60 minutes, you pay 8 coins)");
    expect(lines).toContain("- orderTakeout (30 minutes, you pay 15 coins)");
    const priced = lines.filter((line) => line.includes("you pay")).length;
    expect(priced).toBe(availableOptions(fresh()).filter(({ action }) => actionPrice(action) > 0).length);
    // A shift pays him: that's no price.
    expect(lines).toContain("- workShift (240 minutes)");
  });

  it("has nothing in long-term memory yet", () => {
    expect(values(fresh()).long_term_memories).toBe("- nothing yet");
  });
});

describe("Mando's view of Kimi", () => {
  const quiet: Situation = { heard: null, talkAllowed: true, lastRejection: null };
  const fullHelp = (): WorldState => ({
    ...fresh(),
    kimi: { points: 50, activity: { action: "tidyApartment", startedAt: START, endsAt: START + 3_600_000, words: "" } },
    help: {
      note: "Proud of you.",
      plan: { text: "Shift at 2, film at 7.", madeAt: START },
      contentIdea: "Rate your fridge like a restaurant.",
      cameraSetUp: true,
      workStuffLaidOut: true,
    },
    apartment: { ...fresh().apartment, fridge: { meals: 6, preppedMeals: 2 } },
    items: { controller: "hidden", phone: "hidden" },
  });

  it("shows what she just said, and her help", () => {
    const perception = mandoPromptValues(fullHelp(), EMPTY_MEMORY, EMPTY_LONG_TERM, { ...quiet, heard: "One shift. That's all." }, "words").perception;
    expect(perception).toContain('Kimi just said to you: "One shift. That\'s all."');
    expect(perception).toContain('Kimi left you a note: "Proud of you."');
    expect(perception).toContain('Kimi\'s plan for today: "Shift at 2, film at 7."');
    expect(perception).toContain('Kimi has a content idea for you: "Rate your fridge like a restaurant."');
    expect(perception).toContain("Kimi has set up the camera");
    expect(perception).toContain("work clothes are laid out");
    expect(perception).toContain("2 of them prepped by Kimi");
    expect(perception).toContain("Kimi is tidying the apartment");
  });

  it("never shows points, costs, fortune, luck or that she hid something", () => {
    const text = Object.values(mandoPromptValues(fullHelp(), EMPTY_MEMORY, EMPTY_LONG_TERM, quiet, "words")).join("\n");
    expect(text).not.toMatch(/points?\b|cost|fortune|luck|hidden|hid\b/i);
  });

  it("doesn't see her hiding things", () => {
    const hiding: WorldState = {
      ...fresh(),
      kimi: { points: 46, activity: { action: "hideController", startedAt: START, endsAt: START + 300_000, words: "" } },
    };
    expect(mandoPromptValues(hiding, EMPTY_MEMORY, EMPTY_LONG_TERM, quiet, "words").perception).not.toMatch(/controller.*kimi|kimi.*controller/i);
  });

  it("offers talking to Kimi unless the conversation has gone on too long, and searching when something's missing", () => {
    expect(actions(fresh())).toContain("talkToKimi");
    expect(availableOptions(fresh(), false).map((o) => o.action)).not.toContain("talkToKimi");
    expect(actions(fresh())).not.toContain("searchForItem");
    expect(actions({ ...fresh(), items: { controller: "hidden", phone: "withMando" } })).toContain("searchForItem");
  });
});

describe("long-term memory in Mando's prompt", () => {
  it("fills {{long_term_memories}} from his own long-term memory", () => {
    const longTerm = rememberReflection(EMPTY_LONG_TERM, { week: 1, at: 0, text: "Made rent, barely." });
    const values = mandoPromptValues(createWorld(Date.parse("2026-12-15T21:00:00Z")), EMPTY_MEMORY, longTerm, { heard: null, talkAllowed: true, lastRejection: null }, "words");
    expect(values.long_term_memories).toContain('Week 1: "Made rent, barely."');
  });
});
