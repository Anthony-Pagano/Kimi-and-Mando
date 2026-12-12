// The who's-who card: who Mando and Kimi are, and that both are AIs. It's
// there on someone's first visit. Once they've closed it, their browser
// remembers, and only the small button it leaves behind brings it back.
// Nothing stops while it's open: it's a card beside the home, not a screen
// in front of it.

import type { Visuals } from "../config/visuals";
import { FACES } from "./faces";
import { NAMES } from "./describe";

/** Who they are, a sentence each (docs/design/premise-and-world.md and art-style.md). */
export const WHO = {
  mando: "Laid back, dreams of becoming an influencer, and believes “it'll work itself out”.",
  kimi: "His tiny guardian dragon, who doesn't want him to ruin his life but can only persuade him.",
} as const;
const BOTH = "Both are AIs, living out their own day.";
const TITLE = "Who's who";

/** Where the browser keeps that the card has been closed. */
export const SEEN_KEY = "kimi-mando.who-card";

export interface WhoCardOptions {
  /** Where the rent, their goal, is kept. */
  readonly visuals: Visuals;
  /** The browser's storage. A function, because just asking for it can fail when it's blocked. */
  readonly storage: () => Storage;
  /** Whether something else is open over the card (the history): then Escape isn't meant for it. */
  readonly covered: () => boolean;
  /** What goes beside its small button, in the corner. */
  readonly beside?: readonly HTMLElement[];
}

/** Adds the card and its button to the page. Returns a function that stops it listening for Escape. */
export function addWhoCard(container: HTMLElement, { visuals, storage, covered, beside = [] }: WhoCardOptions): () => void {
  const page = container.ownerDocument;

  const card = page.createElement("section");
  card.className = "who-card";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-labelledby", "who-title");
  card.setAttribute("aria-describedby", "who-words who-both");
  const people = (["mando", "kimi"] as const).map((who) => `<li class="${who}">${FACES[who]}<div><h3>${NAMES[who]}</h3><p>${WHO[who]}</p></div></li>`);
  card.innerHTML = `<h2 id="who-title">${TITLE}</h2><div id="who-words"><p class="goal"><strong>Goal:</strong> ${visuals.stats.rent.coins} coins of rent by Monday, or eviction.</p><ul>${people.join("")}</ul></div><footer><p id="who-both">${BOTH}</p></footer>`;
  const close = page.createElement("button");
  close.type = "button";
  close.textContent = "Got it";
  // Outside the words, so it's always in sight, even where those have to scroll.
  card.querySelector("footer")!.append(close);

  const reopen = page.createElement("button");
  reopen.type = "button";
  reopen.className = "who-button";
  reopen.textContent = TITLE;
  reopen.setAttribute("aria-haspopup", "dialog");

  /** Whether they've closed it before. If the browser won't say, they haven't. */
  function seen(): boolean {
    try {
      return storage().getItem(SEEN_KEY) !== null;
    } catch {
      return false;
    }
  }
  function remember(): void {
    try {
      storage().setItem(SEEN_KEY, "closed");
    } catch {
      // Blocked or full: it comes back next time, and that's all.
    }
  }

  /** The focus shows as a ring only for someone who uses the keyboard: not as the page opens, nor after a click of the mouse (a key's click has no `detail`). */
  const quiet = (on: boolean): void => {
    for (const button of [close, reopen]) button.classList.toggle("quiet", on);
  };
  const clicked = ({ detail }: MouseEvent): void => quiet(detail > 0);

  /** Opens or closes it. The focus goes along, unless it's on something else on the page. */
  function show(open: boolean): void {
    const follows = open || card.contains(page.activeElement);
    card.hidden = !open;
    reopen.hidden = open;
    if (follows) (open ? close : reopen).focus({ preventScroll: true });
  }
  function shut(): void {
    show(false);
    remember();
  }
  close.addEventListener("click", (event) => {
    clicked(event);
    shut();
  });
  reopen.addEventListener("click", (event) => {
    clicked(event);
    show(true);
  });
  const onKey = (event: KeyboardEvent): void => {
    quiet(false);
    if (event.key === "Escape" && !card.hidden && !covered()) shut();
  };
  // Heard before the history hears it: that closes on Escape too, and would already look closed.
  page.addEventListener("keydown", onKey, { capture: true });

  const corner = page.createElement("div");
  corner.className = "corner-buttons";
  corner.append(reopen, ...beside);
  container.append(card, corner);
  quiet(true);
  if (seen()) [card.hidden, reopen.hidden] = [true, false];
  else show(true);
  return () => page.removeEventListener("keydown", onKey, { capture: true });
}
