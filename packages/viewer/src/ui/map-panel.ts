// The public map of his interests: a sheet over the home with every topic he
// ever looked up (interest-map.ts), and a page for each (topic-page.ts).
//
// Closed, it's an empty element: the map is fetched and drawn when somebody
// opens it, and thrown away when they close it. Only the last answer is kept
// for a few minutes, so opening it again doesn't ask the server again.
//
// It's the browser's own <dialog>: that keeps the Tab key inside it, closes
// on Escape, and darkens the page behind it.

import type { InterestMap } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { drawMap } from "./interest-map";
import { el } from "./top-display";
import { drawTopic } from "./topic-page";

export interface MapPanel {
  /** The sheet itself: add it to the page. */
  readonly element: HTMLDialogElement;
  /** Opens it on the map. `from` is the button it was opened with: the keyboard goes back there once it's closed. */
  open(from?: HTMLElement): void;
  close(): void;
  readonly isOpen: boolean;
}

export interface MapPanelOptions {
  /** Gets the map: from the world server, or the made-up one. */
  readonly load: () => Promise<InterestMap>;
  readonly visuals: Visuals;
  /** The time in milliseconds, for how old the last answer is. Default: `performance.now`. */
  readonly now?: () => number;
}

const TITLE = "What Mando is into";
const MINUTE_MS = 60 * 1000;

export function createMapPanel({ load, visuals, now = () => performance.now() }: MapPanelOptions): MapPanel {
  const element = el("dialog", "map-panel");
  element.setAttribute("aria-labelledby", "map-title");
  // So a click on its paper leaves the keyboard in it.
  element.tabIndex = -1;
  const header = el("header", "");
  const back = el("button", "back", "← Map");
  back.type = "button";
  const title = el("h2", "", TITLE);
  title.id = "map-title";
  const close = el("button", "close", "✕");
  close.type = "button";
  close.setAttribute("aria-label", "Close the map");
  header.append(back, title, close);
  /** The part that scrolls, with the map or a topic's page in it. */
  const sheet = el("div", "sheet");
  element.append(header, sheet);

  /** The last answer, and when it came. */
  let answer: { readonly map: InterestMap; readonly at: number } | null = null;
  /** Whether the server has been asked and hasn't answered yet. */
  let asking = false;
  /** The topic whose page is open; null on the map. */
  let shown: string | null = null;
  /** How far down the map was when a topic was opened. */
  let scrolled = 0;
  let openedFrom: HTMLElement | null = null;
  /** How wide it was drawn. */
  let drawnWidth = 0;

  /** The room inside the sheet, without the space round its edges. */
  function room(): number {
    const { paddingLeft, paddingRight } = getComputedStyle(sheet);
    // Never less than one column: tests have no window, and so no width.
    return Math.max(visuals.map.tree.column.least, sheet.clientWidth - (parseFloat(paddingLeft) || 0) - (parseFloat(paddingRight) || 0));
  }

  /** Draws the map, or the page of the topic that's open. */
  function draw(map: InterestMap): void {
    const topic = map.topics.find(({ name }) => name === shown);
    drawnWidth = room();
    back.hidden = !topic;
    title.textContent = topic?.name ?? TITLE;
    sheet.replaceChildren(topic ? drawTopic(topic, map, drawnWidth, visuals, goTo) : drawMap(map, drawnWidth, visuals, goTo));
  }

  /** Opens a topic's page, at its top. */
  function goTo(name: string): void {
    if (!answer) return;
    if (shown === null) scrolled = sheet.scrollTop;
    shown = name;
    draw(answer.map);
    sheet.scrollTop = 0;
    back.focus({ preventScroll: true });
  }

  /** Back to the map, where it was, with the keyboard on the topic they come from. */
  function goBack(): void {
    if (!answer) return;
    const from = shown;
    shown = null;
    draw(answer.map);
    sheet.scrollTop = scrolled;
    // They may have gone on to a topic that's somewhere else on the map: then it scrolls there.
    [...sheet.querySelectorAll<HTMLElement>(".topic")].find(({ dataset }) => dataset.topic === from)?.focus();
  }

  /** Something to read in place of the map. */
  function say(words: string, ...more: readonly Element[]): void {
    const note = el("p", "note", words);
    // A screen reader says it too.
    note.setAttribute("role", "status");
    sheet.replaceChildren(note, ...more);
  }

  function sayItFailed(): void {
    const again = el("button", "again", "Try again");
    again.type = "button";
    again.addEventListener("click", () => {
      void fill();
      // The button is gone with what it was under.
      close.focus();
    });
    say("The map couldn't be fetched.", again);
  }

  /** Shows the map: the one it has if that's still fresh, or else a new one. */
  async function fill(): Promise<void> {
    if (answer && now() - answer.at < visuals.map.keepMinutes * MINUTE_MS) return draw(answer.map);
    say("Getting the map…");
    // Closed and opened again in the meantime: the answer to the first question will do.
    if (asking) return;
    asking = true;
    try {
      answer = { map: await load(), at: now() };
      if (element.open) draw(answer.map);
    } catch (error) {
      console.warn("The map of his interests couldn't be fetched:", error);
      if (element.open) sayItFailed();
    } finally {
      asking = false;
    }
  }

  /** The window has another width (a phone was turned): everything is drawn again to fit. */
  function redraw(): void {
    if (!answer || sheet.querySelector(".note") || room() === drawnWidth) return;
    const { scrollTop } = sheet;
    const focused = element.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.topic : undefined;
    draw(answer.map);
    sheet.scrollTop = scrollTop;
    if (focused !== undefined) [...sheet.querySelectorAll<HTMLElement>(".topic")].find(({ dataset }) => dataset.topic === focused)?.focus();
  }

  back.addEventListener("click", goBack);
  close.addEventListener("click", () => element.close());
  // What's dark beside the sheet belongs to the dialog itself.
  element.addEventListener("click", (event) => {
    if (event.target === element) element.close();
  });
  // The page has keys of its own (C for closer, Escape for the history): not while this is open.
  element.addEventListener("keydown", (event) => event.stopPropagation());
  // Whichever way it was closed.
  element.addEventListener("close", () => {
    sheet.replaceChildren();
    window.removeEventListener("resize", redraw);
    openedFrom?.focus({ preventScroll: true });
    openedFrom = null;
  });

  return {
    element,
    open(from) {
      if (element.open) return;
      openedFrom = from ?? null;
      shown = null;
      scrolled = 0;
      back.hidden = true;
      title.textContent = TITLE;
      element.showModal();
      window.addEventListener("resize", redraw);
      void fill();
    },
    close: () => element.close(),
    get isOpen() {
      return element.open;
    },
  };
}
