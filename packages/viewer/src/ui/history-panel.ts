// The history panel: everything a character thought, said and did, oldest at
// the top, so a visitor arriving late can catch up. It slides in from the
// right when a character (or their bubble) is clicked, or with its button
// (history-button.ts), and follows new
// entries as they arrive unless the visitor has scrolled up to read.
//
// As with the bubbles, the AIs' words are only ever set as plain text.

import type { Visuals } from "../config/visuals";
import type { LogEntry } from "../data/feed";
import { clockTime, eventWords, NAMES, noAnswerWords, refusalWords, turnWords, WORDS_TAG } from "./describe";
import { inTab, type HistoryStore, type HistoryTab } from "./history-store";

export interface HistoryPanel {
  /** The panel itself: add it to the page. */
  readonly element: HTMLElement;
  /** Opens the panel on a tab. `from` is the button it was opened with, if it was: the keyboard goes into the panel, and back there once it's closed. */
  open(tab: HistoryTab, from?: HTMLElement): void;
  close(): void;
  readonly isOpen: boolean;
  readonly tab: HistoryTab;
}

const TAB_LABELS: Readonly<Record<HistoryTab, string>> = { mando: NAMES.mando, kimi: NAMES.kimi, both: "Both" };

/** True when the list is scrolled to (or near) its bottom, so it should keep up with new entries. */
export function atBottom(scrollTop: number, clientHeight: number, scrollHeight: number, slack: number): boolean {
  return scrollHeight - scrollTop - clientHeight <= slack;
}

/** A new element with a class and (plain) text. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

/** One history entry as a list item. */
export function renderEntry(entry: LogEntry, visuals: Visuals): HTMLLIElement {
  const { timeZone } = visuals.history;
  if (entry.kind === "event") {
    const item = el("li", "event");
    item.append(el("span", "tag", clockTime(entry.event.at, timeZone)), eventWords(entry.event));
    return item;
  }
  if (entry.kind === "reflection") {
    const { who, at, week, text } = entry.reflection;
    const item = el("li", `reflection ${who}`);
    item.append(
      el("div", "meta", `${NAMES[who]} · Week ${week}, looking back · ${clockTime(at, timeZone)}`),
      el("p", "reflection-text", text),
    );
    return item;
  }
  const { mind } = entry;
  const words = turnWords(mind);
  const item = el("li", `turn ${mind.who}`);
  item.append(el("div", "meta", `${NAMES[mind.who]} · ${clockTime(mind.at, timeZone)}`));
  if (!words) {
    // No usable answer this turn: say so quietly, and why.
    item.append(el("p", "action refused", `… no answer: ${noAnswerWords(mind)}`));
    return item;
  }
  const thought = el("p", "thought");
  thought.append(el("span", "tag", "thinks"), words.thought);
  item.append(thought);
  if (words.speech) {
    const speech = el("p", `speech ${words.speech.words}`);
    speech.append(el("span", "tag", WORDS_TAG[words.speech.words]), `“${words.speech.text}”`);
    item.append(speech);
  }
  item.append(
    words.refused
      ? el("p", "action refused", `✕ wanted to ${words.action}: ${refusalWords(words.refused)}`)
      : el("p", "action", `→ ${words.action}`),
  );
  return item;
}

export function createHistoryPanel(store: HistoryStore, visuals: Visuals): HistoryPanel {
  const { followSlack, hiddenEvents } = visuals.history;
  const element = el("aside", "history");
  element.hidden = true;
  element.setAttribute("aria-label", "History");
  const header = el("header", "");
  const title = el("h2", "", "History");
  const close = el("button", "close", "✕");
  close.setAttribute("aria-label", "Close history");
  header.append(title, close);
  const tabs = el("nav", "tabs");
  const buttons = {} as Record<HistoryTab, HTMLButtonElement>;
  for (const tab of ["mando", "kimi", "both"] as const) {
    const button = el("button", "", TAB_LABELS[tab]);
    button.dataset.tab = tab;
    button.addEventListener("click", () => show(tab, true));
    buttons[tab] = button;
    tabs.append(button);
  }
  const list = el("ol", "entries");
  // So the arrow keys can scroll it.
  list.tabIndex = 0;
  element.append(header, tabs, list);

  let tab: HistoryTab = "both";
  /** The button it was opened with. */
  let openedFrom: HTMLElement | null = null;

  /** Fills the list for the current tab. Jumps to the newest entries, or keeps up with them if already there. */
  function render(jumpToEnd: boolean): void {
    const follow = jumpToEnd || atBottom(list.scrollTop, list.clientHeight, list.scrollHeight, followSlack);
    const shown = store
      .all()
      .filter((entry) => inTab(entry, tab))
      .filter((entry) => entry.kind !== "event" || !hiddenEvents.includes(entry.event.type));
    list.replaceChildren(...shown.map((entry) => renderEntry(entry, visuals)));
    if (follow) list.scrollTop = list.scrollHeight;
  }

  function show(next: HistoryTab, jumpToEnd: boolean): void {
    tab = next;
    title.textContent = next === "both" ? "History" : `${NAMES[next]}'s history`;
    for (const [name, button] of Object.entries(buttons)) button.setAttribute("aria-pressed", String(name === next));
    render(jumpToEnd);
  }

  function hide(): void {
    const inside = element.contains(document.activeElement);
    element.hidden = true;
    if (inside) openedFrom?.focus({ preventScroll: true });
    openedFrom = null;
  }
  close.addEventListener("click", hide);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hide();
  });
  // While open, new entries appear as they happen.
  store.subscribe(() => {
    if (!element.hidden) render(false);
  });

  return {
    element,
    open(next, from) {
      element.hidden = false;
      show(next, true);
      openedFrom = from ?? null;
      if (from) close.focus({ preventScroll: true });
    },
    close: hide,
    get isOpen() {
      return !element.hidden;
    },
    get tab() {
      return tab;
    },
  };
}
