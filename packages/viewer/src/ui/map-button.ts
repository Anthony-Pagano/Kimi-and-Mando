// The small button that opens the map of his interests, bottom left beside
// the history's. The map itself is map-panel.ts.

import type { MapPanel } from "./map-panel";

/** A small tree on its side, like the map: a dot, and two that grew out of it. Drawn in the text's colour. */
const ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6.5" cy="5.5" r="2.8" /><circle cx="17" cy="12" r="2.3" /><circle cx="17" cy="19" r="2.3" /><path d="M6.5 8.3V17a2 2 0 0 0 2 2h6.2M6.5 12h8.2" /></svg>';

export function createMapButton(panel: MapPanel, page: Document): HTMLButtonElement {
  const button = page.createElement("button");
  button.type = "button";
  button.className = "map-button";
  button.innerHTML = `${ICON}<span>Interests</span>`;
  // Its word isn't shown on a phone.
  button.setAttribute("aria-label", "Interests");
  button.setAttribute("aria-haspopup", "dialog");
  button.title = "Everything Mando got into, and how it went";
  button.addEventListener("click", () => panel.open(button));
  return button;
}
