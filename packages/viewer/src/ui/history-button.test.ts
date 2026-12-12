// @vitest-environment happy-dom
// The history by keyboard: in with the button, and back out to it.

import { beforeEach, describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createHistoryButton } from "./history-button";
import { createHistoryPanel, type HistoryPanel } from "./history-panel";
import { createHistoryStore } from "./history-store";

let panel: HistoryPanel;
let button: HTMLButtonElement;
beforeEach(() => {
  panel = createHistoryPanel(createHistoryStore(VISUALS.history.limit), VISUALS);
  button = createHistoryButton(panel, document);
  document.body.replaceChildren(panel.element, button);
  button.focus();
});
const close = (): HTMLButtonElement => panel.element.querySelector<HTMLButtonElement>(".close")!;

describe("the history button", () => {
  it("opens everything that happened, and takes the keyboard there", () => {
    button.click();
    expect(panel.isOpen).toBe(true);
    expect(panel.tab).toBe("both");
    expect(document.activeElement).toBe(close());
  });

  it("gets the keyboard back when the history closes, whichever way", () => {
    for (const shut of [() => close().click(), () => void document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })), () => button.click()]) {
      button.click();
      shut();
      expect(panel.isOpen).toBe(false);
      expect(document.activeElement).toBe(button);
    }
  });

  it("leaves the keyboard where it is when a character was clicked, or someone has gone on to something else", () => {
    panel.open("mando");
    expect(document.activeElement).toBe(button);
    panel.close();
    const other = document.createElement("button");
    document.body.append(other);
    button.click();
    other.focus();
    panel.close();
    expect(document.activeElement).toBe(other);
  });

  it("has a name where only its picture shows", () => {
    expect(button.getAttribute("aria-label")).toBe("History");
    expect(button.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });
});
