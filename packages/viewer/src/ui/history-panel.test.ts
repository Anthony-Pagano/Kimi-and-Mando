// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { atBottom, createHistoryPanel } from "./history-panel";
import { createHistoryStore } from "./history-store";
import { event, kimiTurn, mandoTurn, noAnswerTurn, reflection } from "./test-entries";

// Wed 9 Dec 2026, 14:05 in Sydney.
const AT = Date.parse("2026-12-09T03:05:00Z");

function setUp() {
  const store = createHistoryStore(VISUALS.history.limit);
  const panel = createHistoryPanel(store, VISUALS);
  document.body.replaceChildren(panel.element);
  const items = (): HTMLLIElement[] => [...panel.element.querySelectorAll("li")];
  const texts = (): string[] => items().map((item) => item.textContent ?? "");
  return { store, panel, items, texts };
}

describe("the history panel", () => {
  it("starts closed, and opens on whoever was clicked", () => {
    const { panel } = setUp();
    expect(panel.isOpen).toBe(false);
    panel.open("kimi");
    expect(panel.isOpen).toBe(true);
    expect(panel.tab).toBe("kimi");
    expect(panel.element.querySelector("h2")!.textContent).toBe("Kimi's history");
    expect(panel.element.querySelector('[data-tab="kimi"]')!.getAttribute("aria-pressed")).toBe("true");
  });

  it("shows a character's turns oldest first, with world events, and no one else's turns", () => {
    const { store, panel, texts } = setUp();
    store.add([
      mandoTurn(AT, "first"),
      kimiTurn(AT + 1, "hers"),
      event({ type: "newWeek", at: AT + 2, points: 100 }),
      mandoTurn(AT + 3, "second"),
    ]);
    panel.open("mando");
    expect(texts()).toHaveLength(3);
    expect(texts()[0]).toContain("first");
    expect(texts()[1]).toContain("A new week");
    expect(texts()[2]).toContain("second");
    // Both: everything.
    (panel.element.querySelector('[data-tab="both"]') as HTMLElement).click();
    expect(texts()).toHaveLength(4);
  });

  it("shows the time, thought, speech with what became of it, and the action", () => {
    const { store, panel, items } = setUp();
    store.add([mandoTurn(AT, "So tired.", "Five more minutes.", "unheard")]);
    panel.open("mando");
    const turn = items()[0]!;
    expect(turn.querySelector(".meta")!.textContent).toBe("Mando · Wed 14:05");
    expect(turn.querySelector(".thought")!.textContent).toContain("So tired.");
    expect(turn.querySelector(".speech.unheard")!.textContent).toBe("unheard“Five more minutes.”");
    expect(turn.querySelector(".action")!.textContent).toBe("→ scroll phone");
  });

  it("says why an action was refused", () => {
    const { store, panel, items } = setUp();
    store.add([mandoTurn(AT, "Food.", "", null, { outcome: "rejected", reason: "the fridge is empty", action: "eatFromFridge" })]);
    panel.open("mando");
    expect(items()[0]!.querySelector(".refused")!.textContent).toBe("✕ wanted to eat from fridge: the fridge is empty");
    expect(items()[0]!.querySelector(".speech")).toBeNull();
    // In the audience's words, not the ones for their AIs.
    store.add([kimiTurn(AT + 1, "He needs a plan.", "", null, { outcome: "rejected", reason: "Not enough points: makePlan costs 2, you have 0.", action: "makePlan" })]);
    panel.open("kimi");
    expect(items()[0]!.querySelector(".refused")!.textContent).toBe("✕ wanted to make plan: Not enough points: it costs 2, she has 0.");
  });

  it("says quietly when a turn had no answer, and why", () => {
    const { store, panel, items } = setUp();
    store.add([noAnswerTurn(AT, "mando", "failed", "the AI call timed out")]);
    panel.open("mando");
    expect(items()[0]!.querySelector(".refused")!.textContent).toBe("… no answer: the AI couldn't be reached");
    expect(items()[0]!.querySelector(".thought")).toBeNull();
  });

  it("shows weekly reflections in their character's tab", () => {
    const { store, panel, texts } = setUp();
    store.add([reflection("kimi", AT, 3, "He paid. Barely.")]);
    panel.open("kimi");
    expect(texts()[0]).toContain("Week 3, looking back");
    expect(texts()[0]).toContain("He paid. Barely.");
    panel.open("mando");
    expect(texts()).toHaveLength(0);
  });

  it("leaves out events the turns already tell (he started scrolling his phone)", () => {
    const { store, panel, texts } = setUp();
    store.add([event({ type: "actionStarted", at: AT, action: "scrollPhone", minutes: 30 })]);
    // Nor how lucky the week will be: that's for the log.
    store.add([event({ type: "luckWeekRolled", at: AT, week: "drought" })]);
    panel.open("both");
    expect(texts()).toHaveLength(0);
  });

  it("keeps AI text as plain text", () => {
    const { store, panel, items } = setUp();
    store.add([mandoTurn(AT, "<img src=x onerror=alert(1)>", "<b>hi</b>", "aloud")]);
    panel.open("mando");
    expect(items()[0]!.querySelector("img, b")).toBeNull();
    expect(items()[0]!.textContent).toContain("<img src=x onerror=alert(1)>");
  });

  it("adds new entries while it's open", () => {
    const { store, panel, texts } = setUp();
    panel.open("both");
    store.add([kimiTurn(AT, "late")]);
    expect(texts()).toHaveLength(1);
  });

  it("closes with its button or Escape", () => {
    const { panel } = setUp();
    panel.open("mando");
    (panel.element.querySelector(".close") as HTMLElement).click();
    expect(panel.isOpen).toBe(false);
    panel.open("mando");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(panel.isOpen).toBe(false);
  });

  it("keeps up with new entries only when the visitor is at (or near) the bottom", () => {
    const slack = VISUALS.history.followSlack;
    expect(atBottom(600, 400, 1000, slack)).toBe(true);
    expect(atBottom(600 - slack, 400, 1000, slack)).toBe(true);
    expect(atBottom(100, 400, 1000, slack)).toBe(false);
  });
});
