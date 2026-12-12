// The moments around the rent that nobody should miss: a banner for a few
// seconds when it's paid, or when they're evicted; and once he has moved out,
// the window going dark for a moment, and the new apartment (the style sheet
// does that, or shows a banner like the others to someone who asked for less
// motion). It says only what the
// event itself says, and only for an event that comes in while somebody is
// watching (an update's `log`): never for the history sent on connecting,
// nor for a moment somebody has gone back to.

import type { WorldEvent } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { LogEntry, WorldSource } from "../data/feed";

/** What the banner says: a word or two, big, and the rest under it. */
export interface Moment {
  readonly kind: "paid" | "evicted" | "moved";
  readonly title: string;
  /** Empty if there's nothing to add. */
  readonly text: string;
}

/** "1 coin", "91 coins"; nothing for none. */
const some = (count: number, thing: string): string[] => (count > 0 ? [`${count.toLocaleString("en-AU")} ${thing}${count === 1 ? "" : "s"}`] : []);

function momentOf(event: WorldEvent): Moment | null {
  if (event.type === "rentPaid") return { kind: "paid", title: "Rent paid.", text: "One more week." };
  if (event.type === "actionFinished" && event.action === "movingOut") return { kind: "moved", title: "A new apartment", text: "" };
  if (event.type !== "evicted") return null;
  const gone = [...some(event.coinsTaken, "coin"), ...some(event.followersLost, "follower")];
  return { kind: "evicted", title: "Evicted.", text: gone.length > 0 ? `${gone.join(" and ")} gone.` : "" };
}

/** The last of these entries that's a moment, if any is. */
export function momentIn(entries: readonly LogEntry[]): Moment | null {
  return entries.reduce<Moment | null>((last, entry) => (entry.kind === "event" ? (momentOf(entry.event) ?? last) : last), null);
}

export interface Moments {
  /** Always on the page, or a screen reader might not read out what comes into it. Empty most of the time. */
  readonly element: HTMLElement;
  /** Shows the last moment among these entries. It takes the place of one that's still on, so they never pile up. */
  show(entries: readonly LogEntry[]): void;
  /** Takes away the one that's on. */
  clear(): void;
}

export function createMoments({ moments }: Visuals): Moments {
  const element = document.createElement("div");
  element.className = "moments";
  element.setAttribute("role", "status");
  let over: ReturnType<typeof setTimeout> | undefined;
  const clear = (): void => {
    clearTimeout(over);
    element.replaceChildren();
  };
  return {
    element,
    clear,
    show(entries) {
      const moment = momentIn(entries);
      if (moment === null) return;
      const banner = document.createElement("div");
      banner.className = `moment ${moment.kind}`;
      for (const [name, words] of [["title", moment.title], ["text", moment.text]] as const) {
        if (words === "") continue;
        const line = document.createElement("p");
        line.className = name;
        line.textContent = words;
        banner.append(line);
      }
      element.replaceChildren(banner);
      clearTimeout(over);
      over = setTimeout(clear, (moment.kind === "moved" ? moments.dark.seconds : moments.seconds) * 1000);
    },
  };
}

/** Puts them on the page, right over the picture of the home and so under the bubbles and everything else. They follow every update from the source. */
export function addMoments(picture: HTMLElement, source: WorldSource, visuals: Visuals): Moments {
  const made = createMoments(visuals);
  picture.after(made.element);
  source.subscribe(({ log, backlog }) => {
    // A history of its own comes with another moment, or another game: what was on isn't from there.
    if (backlog) made.clear();
    made.show(log);
  });
  return made;
}
