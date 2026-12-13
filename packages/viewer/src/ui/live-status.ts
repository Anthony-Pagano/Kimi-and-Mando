// The live world's status, top left: a note while the page isn't connected
// to the world server, and (for the author, with `?controls`) buttons to set
// the world's speed. Visitors only watch: any viewer could change the speed,
// so the buttons stay hidden unless asked for.

import type { Speed } from "@kimi-mando/shared";
import type { Connection, LiveSource } from "../data/live-source";

/** What the note says for each connection; live shows no note. */
export const CONNECTION_NOTES: Readonly<Record<Connection, string | null>> = {
  connecting: "Connecting to the apartment…",
  live: null,
  incompatible: "This page is out of date: reload it to watch.",
  badAddress: "The apartment's address in this page's link is wrong.",
};

const SPEED_LABELS: Readonly<Record<Speed, string>> = {
  paused: "Pause",
  realTime: "Real time",
  fastForward: "Fast-forward",
};

export interface LiveStatus {
  readonly element: HTMLElement;
}

export function createLiveStatus(source: LiveSource, options: { readonly controls: boolean }): LiveStatus {
  const element = document.createElement("div");
  element.className = "live-status";
  const note = document.createElement("p");
  note.className = "connection";
  element.append(note);

  function showConnection(connection: Connection): void {
    const text = CONNECTION_NOTES[connection];
    note.textContent = text ?? "";
    note.hidden = text === null;
  }
  showConnection(source.connection);
  source.watchConnection(showConnection);

  if (options.controls) {
    const speeds = document.createElement("nav");
    speeds.className = "speeds";
    speeds.setAttribute("aria-label", "World speed");
    const buttons = new Map<Speed, HTMLButtonElement>();
    for (const speed of Object.keys(SPEED_LABELS) as Speed[]) {
      const button = document.createElement("button");
      button.textContent = SPEED_LABELS[speed];
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => source.setSpeed(speed));
      buttons.set(speed, button);
      speeds.append(button);
    }
    element.append(speeds);
    // The world's clock says which speed it's at; a click only asks, and the next update shows it.
    // Only usable while connected: otherwise a click would go nowhere.
    const enable = (connection: Connection): void => {
      for (const button of buttons.values()) button.disabled = connection !== "live";
    };
    enable(source.connection);
    source.watchConnection(enable);
    source.subscribe(({ state, clock }) => {
      speeds.hidden = state.content.live !== null; // a game that posts to Instagram only runs in real time
      if (!clock) return;
      for (const [speed, button] of buttons) button.setAttribute("aria-pressed", String(speed === clock.speed));
    });
  }
  return { element };
}
