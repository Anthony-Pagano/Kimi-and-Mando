// The small button that opens the history, bottom left beside "Who's who":
// the way there for someone without a mouse, or who hasn't found out that
// Mando and Kimi can be clicked. The panel itself is history-panel.ts.

import type { HistoryPanel } from "./history-panel";

/** A clock with an arrow going back round it, drawn in the text's colour. */
const ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4.5 8.8" /><path d="M4.5 4.6v4.2h4.2" /><path d="M12 8v4.2l2.8 1.7" /></svg>';

/** Makes the button. It opens the panel on everything that happened, and the keyboard goes along into it and back. */
export function createHistoryButton(panel: HistoryPanel, page: Document): HTMLButtonElement {
  const button = page.createElement("button");
  button.type = "button";
  button.className = "history-button";
  button.innerHTML = `${ICON}<span>History</span>`;
  // Its word isn't shown on a phone.
  button.setAttribute("aria-label", "History");
  button.setAttribute("aria-haspopup", "dialog");
  button.title = "What they thought, said and did";
  button.addEventListener("click", () => (panel.isOpen ? panel.close() : panel.open("both", button)));
  return button;
}
