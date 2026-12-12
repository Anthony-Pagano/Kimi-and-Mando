// @vitest-environment happy-dom
// The closer view's button and key: what they say, and that they ask for the view.

import { beforeEach, describe, expect, it } from "vitest";
import type { CloserView } from "../scene/closer-view";
import { createCloserButton } from "./closer-button";

/** A view that only remembers whether it's on. */
function pretendView(): CloserView {
  const watchers: ((on: boolean) => void)[] = [];
  let on = false;
  return {
    get on() {
      return on;
    },
    toggle() {
      on = !on;
      for (const watcher of watchers) watcher(on);
    },
    watch: (watcher) => void watchers.push(watcher),
    update: () => {},
  };
}

describe("createCloserButton", () => {
  // A page of its own each time, so no earlier button hears the key as well.
  let page: Document;
  let view: CloserView;
  let button: HTMLButtonElement;
  beforeEach(() => {
    page = document.implementation.createHTMLDocument();
    view = pretendView();
    button = createCloserButton(view, page);
    page.body.append(button);
  });
  const press = (key: string, more: KeyboardEventInit = {}, on: Element = page.body): void =>
    void on.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...more }));

  it("says what it does, and its key, to a screen reader", () => {
    expect(button.getAttribute("aria-label")).toBe("Closer view of Mando");
    expect(button.getAttribute("aria-keyshortcuts")).toBe("C");
    expect(button.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("turns the view on and off, and shows which", () => {
    expect(button.getAttribute("aria-pressed")).toBe("false");
    button.click();
    expect(view.on).toBe(true);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    button.click();
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("shows it's off again when the view is let go of elsewhere", () => {
    button.click();
    view.toggle();
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("does the same with its key, small or capital", () => {
    press("c");
    expect(view.on).toBe(true);
    press("C");
    expect(view.on).toBe(false);
  });

  it("leaves copying, a key held down, other keys and typing alone", () => {
    const field = page.createElement("input");
    page.body.append(field);
    press("c", { ctrlKey: true });
    press("c", { metaKey: true });
    press("c", { repeat: true });
    press("x");
    press("c", {}, field);
    expect(view.on).toBe(false);
  });

  it("works with a slider in hand: nobody types in that", () => {
    const slider = page.createElement("input");
    slider.type = "range";
    page.body.append(slider);
    press("c", {}, slider);
    expect(view.on).toBe(true);
  });
});
