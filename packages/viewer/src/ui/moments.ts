// The moments around the rent that nobody should miss: a banner for a few
// seconds when it's paid, or when they're evicted. It says only what the
// event itself says, and only for an event that comes in while somebody is
// watching (an update's `log`): never for the history sent on connecting,
// nor for a moment somebody has gone back to.

import type { WorldEvent } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { LogEntry, WorldSource } from "../data/feed";

/** What the banner says: a word or two, big, and the rest under it. */
export interface Moment {
  readonly kind: "paid" | "evicted";
  readonly title: string;
  /** Empty if there's nothing to add. */
  readonly text: string;
}

/** "1 coin", "91 coins"; nothing for none. */
const some = (count: number, thing: string): string[] => (count > 0 ? [`${count.toLocaleString("en-AU")} ${thing}${count === 1 ? "" : "s"}`] : []);

function momentOf(event: WorldEvent): Moment | null {
  if (event.type === "rentPaid") return { kind: "paid", title: "Rent paid.", text: "One more week." };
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
}

export function createMoments({ moments }: Visuals): Moments {
  const element = document.createElement("div");
  element.className = "moments";
  element.setAttribute("role", "status");
  let over: ReturnType<typeof setTimeout> | undefined;
  return {
    element,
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
      over = setTimeout(() => element.replaceChildren(), moments.seconds * 1000);
    },
  };
}

/** Puts them on the page, under the layer of bubbles, so what they say is never hidden. They follow every update from the source. */
export function addMoments(bubbleLayer: HTMLElement, source: WorldSource, visuals: Visuals): Moments {
  const made = createMoments(visuals);
  bubbleLayer.before(made.element);
  source.subscribe(({ log }) => made.show(log));
  return made;
}
