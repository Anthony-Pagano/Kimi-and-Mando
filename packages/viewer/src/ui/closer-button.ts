// The button for the closer view, bottom right, and its key. The view itself
// is scene/closer-view.ts; this only asks for it, and shows whether it's on.

import type { CloserView } from "../scene/closer-view";

/** The key that does the same as the button. */
export const CLOSER_KEY = "c";

/** A round looking glass, drawn in the text's colour. */
const ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" /><path d="M15.2 15.2 20 20" /></svg>';

/** Makes the button. Its key works anywhere on the `page`, except while someone is typing. */
export function createCloserButton(view: CloserView, page: Document): HTMLButtonElement {
  const button = page.createElement("button");
  button.type = "button";
  button.className = "closer";
  button.innerHTML = ICON;
  button.append("Closer");
  button.setAttribute("aria-label", "Closer view of Mando");
  button.setAttribute("aria-keyshortcuts", CLOSER_KEY.toUpperCase());
  button.title = `See Mando up close (${CLOSER_KEY.toUpperCase()})`;
  const show = (on: boolean): void => button.setAttribute("aria-pressed", String(on));
  show(view.on);
  view.watch(show);
  button.addEventListener("click", () => view.toggle());
  page.addEventListener("keydown", (event) => {
    // Held down, or with Ctrl and the like (Ctrl+C copies), it isn't meant for this.
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.key.toLowerCase() !== CLOSER_KEY) return;
    if (event.target instanceof Element && event.target.closest("input:not([type=range]), textarea, select, [contenteditable]")) return;
    view.toggle();
  });
  return button;
}
