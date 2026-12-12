// The slider back through the last game day, along the bottom of the page. It
// opens at now, on the right. Slid back, or stepped back with ◀ from one
// thing they did to the one before, the whole page shows that moment, and a
// row over the slider says so, with the way back to now. It only asks the
// recorder (data/look-back.ts) to go somewhere; the page follows that.
//
// As with the bubbles, the AIs' words are only ever set as plain text.

import type { EpochMs } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { LookBack } from "../data/look-back";
import { clockTime, turnWords } from "./describe";
import { doingWords, stopsOf, type Stop } from "./stops";

const HOUR_MS = 60 * 60 * 1000;

export interface LookBackBar {
  /** The bar: add it to the page. */
  readonly element: HTMLElement;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function button(className: string, text: string, label?: string): HTMLButtonElement {
  const made = el("button", className, text);
  made.type = "button";
  if (label) made.setAttribute("aria-label", label);
  return made;
}

/** What was said in the turn that started it, or else thought. */
function quoteOf({ turn }: Stop): string | null {
  const words = turn && turnWords(turn);
  return words ? `“${words.speech?.text ?? words.thought}”` : null;
}

/** `onFrame` calls back before the next picture is drawn; tests pass their own. */
export function createLookBackBar(lookBack: LookBack, visuals: Visuals, onFrame: (go: () => void) => void = (go) => void requestAnimationFrame(go)): LookBackBar {
  const element = el("section", "look-back");
  element.setAttribute("aria-label", "Looking back");
  // The row over the slider, only there while looking back, so the track never changes its size.
  const row = el("div", "looking-back");
  const caption = el("p", "");
  caption.setAttribute("role", "status");
  const toLive = button("to-live", "Back to live");
  row.append(caption, toLive);
  // The mark after each arrow asks for a plain one: some phones would draw an emoji.
  const earlier = button("earlier", "◀\uFE0E", "The thing they did before this");
  const later = button("later", "▶\uFE0E", "The next thing they did");
  const track = el("div", "track");
  const marks = el("div", "marks");
  marks.setAttribute("aria-hidden", "true");
  const slider = el("input", "");
  slider.type = "range";
  slider.min = "0";
  slider.setAttribute("aria-label", "Look back over the last game day");
  const ends = el("div", "ends");
  ends.setAttribute("aria-hidden", "true");
  const from = el("span", "from");
  const to = el("span", "to");
  ends.append(from, to);
  track.append(marks, slider, ends);
  const bar = el("div", "bar");
  bar.append(earlier, later, track);
  element.append(row, bar);

  /** The stop the visitor is at, if they stepped (or slid) right onto one; null in between, and live. */
  let stop: Stop | null = null;
  let stops: readonly Stop[] = [];
  /** Where the thumb was slid to, if the page hasn't gone there yet: it does once a frame at most, as it takes a moment. */
  let slidTo: EpochMs | "now" | null = null;
  /** The marks as they were last drawn. */
  let drawn = "";

  /** Where ◀ and ▶ go from here; null: nowhere. After the last stop comes now. */
  function around(): { readonly before: Stop | null; readonly after: Stop | "now" | null } {
    const { at } = lookBack;
    if (at === null) return { before: stops.at(-1) ?? null, after: null };
    const here = stop;
    const on = here ? stops.findIndex((each) => each.at === here.at && each.words === here.words) : -1;
    const before = on >= 0 ? on - 1 : stops.findLastIndex((each) => each.at < at);
    const after = on >= 0 ? on + 1 : stops.findIndex((each) => each.at > at);
    return { before: stops[before] ?? null, after: (after >= 0 && stops[after]) || "now" };
  }

  function goToStop(next: Stop): void {
    stop = next;
    slidTo = null;
    // The focus stays on the button, so the caption is what's read out.
    caption.setAttribute("aria-live", "polite");
    lookBack.goTo(next.at, next.turn ?? undefined);
    say();
  }

  function goLive(): void {
    slidTo = null;
    lookBack.goLive();
  }

  /** Goes where the thumb is by now. */
  function goWhereSlid(): void {
    const time = slidTo;
    if (time === null) return;
    if (time === "now") return goLive();
    slidTo = null;
    // Right on a stop: the last thing that happened then, which is what the page shows too.
    stop = stops.findLast((each) => each.at === time) ?? null;
    // The slider says where it is by itself.
    caption.setAttribute("aria-live", "off");
    lookBack.goTo(time, stop?.turn ?? undefined);
    say();
  }

  /** Says which moment this is. Only once the visitor goes somewhere: it stays true however far the world has gone on. */
  function say(): void {
    const { at, moments } = lookBack;
    row.hidden = at === null;
    if (at === null) {
      slider.setAttribute("aria-valuetext", "Now");
      return;
    }
    const time = clockTime(at, visuals.history.timeZone);
    const moment = moments.findLast(({ state }) => state.time <= at);
    const doing = stop?.words ?? (moment ? doingWords(moment.state) : null);
    const quote = stop && quoteOf(stop);
    const lead = el("strong", "", "Looking back");
    caption.replaceChildren(lead, ["", time, doing, quote].filter((part) => part !== null).join(" · "));
    // Too long for a phone, it's cut short there.
    caption.title = quote ?? "";
    slider.setAttribute("aria-valuetext", [time, doing].filter((part) => part !== null).join(", "));
  }

  /** Turns a button off or on. One that's in use as it goes off hands over to the slider, or the keyboard would have nowhere to go on from. */
  function turnOff(which: HTMLButtonElement, off: boolean): void {
    const inUse = document.activeElement === which;
    which.disabled = off;
    if (off && inUse) slider.focus();
  }

  /** Follows the recorder: how far back there is to go, where the visitor is in it, and what's marked. */
  function follow(): void {
    const { moments, at } = lookBack;
    const last = moments.length - 1;
    stops = stopsOf(moments);
    // "Back to live" goes away with its row.
    const handsOver = at === null && row.contains(document.activeElement);
    if (at === null && !row.hidden) {
      stop = null;
      say();
    }
    const off = last < 1;
    slider.disabled = off;
    slider.max = String(Math.max(0, last));
    const thumb = slidTo === "now" ? null : (slidTo ?? at);
    slider.value = String(Math.max(0, thumb === null ? last : moments.findLastIndex(({ state }) => state.time <= thumb)));
    if (handsOver) slider.focus();
    const { before, after } = around();
    turnOff(earlier, off || before === null);
    turnOff(later, off || after === null);

    const [first, newest] = [moments[0]?.state.time ?? 0, moments[last]?.state.time ?? 0];
    const { hours } = visuals.lookBack;
    from.textContent = off ? "Fills in as you watch" : newest - first >= hours * HOUR_MS ? `${hours} h ago` : clockTime(first, visuals.history.timeZone);
    to.textContent = "now";

    const steps = new Map(moments.map(({ state }, step) => [state.time, step]));
    const places = off ? [] : stops.map((each) => [each.kind, `${(100 * steps.get(each.at)!) / last}%`] as const);
    if (drawn === String(places)) return;
    drawn = String(places);
    marks.replaceChildren(
      ...places.map(([kind, left]) => {
        const mark = el("span", kind);
        mark.style.left = left;
        return mark;
      }),
    );
  }

  slider.addEventListener("input", () => {
    const { moments } = lookBack;
    const step = Number(slider.value);
    const asked = slidTo !== null;
    slidTo = step >= moments.length - 1 ? "now" : moments[step]!.state.time;
    if (!asked) onFrame(goWhereSlid);
  });
  earlier.addEventListener("click", () => {
    const { before } = around();
    if (before) goToStop(before);
  });
  later.addEventListener("click", () => {
    const { after } = around();
    if (after === "now") goLive();
    else if (after) goToStop(after);
  });
  toLive.addEventListener("click", () => {
    goLive();
    // This button is gone now. (Not every browser gives a button the focus when it's clicked, so `follow` may not have seen it.)
    slider.focus();
  });

  say();
  follow();
  lookBack.watch(follow);
  return { element };
}
