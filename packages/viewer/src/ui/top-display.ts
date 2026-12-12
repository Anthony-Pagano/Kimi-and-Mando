// The display along the top of the window, like a game's: how Mando is, as
// four little pictures with a bar each (top left), and his coins and
// followers (top right). A full bar is always good, and the picture of a bad
// one rocks. Clicking one (or pointing at it) says how he feels about it, its
// number, and the last game day as a little line.
//
// Under his coins is what they're for: the rent, as a bar that fills with
// them, how much is missing and how long is left. Its card says what happens
// if he's short.
//
// It only shows what each update's world state says; the one thing it keeps
// is the needs it has been shown, for the little lines. The pictures are made
// by blender/build_icons.py; colours and sizes come from VISUALS.stats
// (through theme.ts and ui.css).

import type { Clock, Needs, WorldState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { WorldSource } from "../data/feed";
import { createNeedSamples, type NeedSample } from "./need-samples";
import { rentBand, rentWords } from "./rent-words";

/** How good a need is: good, starting to be felt, or bad. */
export type Band = "good" | "warning" | "bad";

/** The needs, in the order they're shown, each with its picture in public/icons. */
const NEEDS = [
  ["hunger", "hunger"],
  ["energy", "energy"],
  ["cleanliness", "cleanliness"],
  ["boredom", "fun"],
] as const satisfies readonly (readonly [keyof Needs, string])[];

/** The numbers at the top right, each with its picture. */
const COUNTS = [
  { key: "followers", label: "Followers", read: (state: WorldState): number => state.content.followers },
  { key: "coins", label: "Coins", read: (state: WorldState): number => state.coins },
] as const;

/** SVG elements need their own namespace to be drawn. */
const SVG = "http://www.w3.org/2000/svg";

/** Which band a need's value is in, by the design's thresholds (in VISUALS.stats.needs). */
export function needBand(need: keyof Needs, value: number, visuals: Visuals): Band {
  const spec = visuals.stats.needs[need];
  // "Worse than a line": under it, or over it for boredom.
  const past = (line: number): boolean => (spec.highIsBad ? value > line : value < line);
  if (spec.bad !== null && past(spec.bad)) return "bad";
  if (past(spec.warning)) return "warning";
  return "good";
}

/** The word beside a need: none when it's good, else the design's word for its band. */
export function needFeeling(need: keyof Needs, value: number, visuals: Visuals): string {
  const spec = visuals.stats.needs[need];
  const band = needBand(need, value, visuals);
  if (band === "good") return "";
  if (spec.worst && value > spec.worst.above) return spec.worst.word;
  return spec.words[band];
}

/**
 * Where each sample sits on a need's little line, as SVG points "x,y". Left
 * is a game day ago, right is now; the bottom is an empty bar and the top a full one. The dot's
 * radius is kept clear on every side so the dot at the end isn't cut off.
 */
export function trendPoints(samples: readonly NeedSample[], need: keyof Needs, now: number, visuals: Visuals): string {
  const { windowMs, trend } = visuals.stats;
  const pad = trend.dotRadius;
  const plotWidth = trend.width - 2 * pad;
  const plotHeight = trend.height - 2 * pad;
  return samples
    .map(({ at, needs }) => {
      const x = pad + ((at - (now - windowMs)) / windowMs) * plotWidth;
      const y = pad + (1 - fullness(need, needs[need], visuals) / 100) * plotHeight;
      return `${x},${y}`;
    })
    .join(" ");
}

/** How full a need's bar is, 0 to 100. Boredom is turned round (it's shown as fun), so a full bar is always good. */
export function fullness(need: keyof Needs, value: number, visuals: Visuals): number {
  const full = visuals.stats.needs[need].highIsBad ? 100 - value : value;
  // Never more than full or less than empty, so a bar or line can't spill out of its box.
  return Math.min(100, Math.max(0, full));
}

/** A new page element with a class and, optionally, its text. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

/** One of the pictures. The words beside it say what it is, so it has none of its own. */
function picture(name: string): HTMLImageElement {
  const image = el("img", "picture");
  image.src = `${import.meta.env.BASE_URL}icons/${name}.png`;
  image.alt = "";
  image.draggable = false;
  return image;
}

/** A need's little line over the last game day: a faint box for the whole day, the line so far, and a dot at now. */
function littleLine(need: keyof Needs, visuals: Visuals) {
  const { trend } = visuals.stats;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "trend");
  svg.setAttribute("width", String(trend.width));
  svg.setAttribute("height", String(trend.height));
  svg.setAttribute("viewBox", `0 0 ${trend.width} ${trend.height}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${visuals.stats.needs[need].label} over the last game day`);
  const day = document.createElementNS(SVG, "rect");
  day.setAttribute("class", "day");
  day.setAttribute("width", String(trend.width));
  day.setAttribute("height", String(trend.height));
  day.setAttribute("rx", String(trend.round));
  const line = document.createElementNS(SVG, "polyline");
  line.setAttribute("stroke-width", String(trend.lineWidth));
  const dot = document.createElementNS(SVG, "circle");
  dot.setAttribute("r", String(trend.dotRadius));
  svg.append(day, line, dot);
  return {
    svg,
    show(now: number, samples: readonly NeedSample[]): void {
      const points = trendPoints(samples, need, now, visuals);
      line.setAttribute("points", points);
      // The dot sits on the newest point (the last one, at the right edge).
      const [x = "0", y = "0"] = (points.split(" ").at(-1) ?? "").split(",");
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
    },
  };
}

/** Makes a click on the button open the card beside it (the style sheet shows it), and another close it. */
function opensItsCard(button: HTMLButtonElement): void {
  button.type = "button";
  const open = (on: boolean): void => button.setAttribute("aria-expanded", String(on));
  open(false);
  button.addEventListener("click", () => open(button.getAttribute("aria-expanded") !== "true"));
  // Closed again by Escape, or by going on to something else.
  button.addEventListener("keydown", (event) => event.key === "Escape" && open(false));
  button.addEventListener("blur", () => open(false));
}

/** One need: its picture on the end of its bar, and a card that opens under it: how he feels about it, its number and its little line. */
function needGauge(need: keyof Needs, icon: string, visuals: Visuals) {
  const { label } = visuals.stats.needs[need];
  const item = el("li", "need");
  item.dataset.need = need;
  const button = el("button", "gauge");
  opensItsCard(button);
  const bar = el("span", "bar");
  const fill = el("span", "fill");
  bar.append(fill);
  button.append(picture(icon), bar);
  const card = el("div", "card");
  const feeling = el("span", "feeling");
  const value = el("span", "value");
  const head = el("div", "head");
  head.append(el("span", "name", label), feeling, value);
  const line = littleLine(need, visuals);
  card.append(head, line.svg);
  item.append(button, card);

  return {
    item,
    show(now: number, current: number, samples: readonly NeedSample[]): void {
      const full = fullness(need, current, visuals);
      const words = needFeeling(need, current, visuals);
      item.classList.remove("good", "warning", "bad");
      item.classList.add(needBand(need, current, visuals));
      fill.style.width = `${full}%`;
      feeling.textContent = words;
      value.textContent = String(Math.round(full));
      button.setAttribute("aria-label", `${label}: ${Math.round(full)} out of 100${words && `, ${words}`}`);
      line.show(now, samples);
    },
  };
}

/** One number with its picture. When it changes, the change floats off it: "+15". */
function counter(key: string, label: string) {
  const item = el("li", "count");
  item.dataset.count = key;
  const value = el("span", "value");
  item.append(picture(key === "coins" ? "coin" : key), el("span", "label", label), value);
  let last: number | null = null;
  return {
    item,
    show(now: number): void {
      if (now === last) return;
      value.textContent = now.toLocaleString("en-AU");
      item.querySelector(".change")?.remove();
      // The first number isn't a change: the page has just been opened.
      if (last !== null) {
        const change = el("span", now > last ? "change up" : "change down", `${now > last ? "+" : "−"}${Math.abs(now - last).toLocaleString("en-AU")}`);
        // For the eye only; the number itself is what's read out.
        change.setAttribute("aria-hidden", "true");
        change.addEventListener("animationend", () => change.remove());
        item.append(change);
      }
      last = now;
    },
  };
}

/** The rent: how much of it his coins cover, what's missing and the time left, and a card with what happens if he's short. */
function rentTag(visuals: Visuals) {
  const rent = visuals.stats.rent.coins;
  const item = el("li", "rent");
  item.dataset.count = "rent";
  const button = el("button", "goal");
  opensItsCard(button);
  const value = el("span", "value");
  const head = el("span", "head");
  head.append(el("span", "name", "Rent"), value);
  const bar = el("span", "bar");
  const fill = el("span", "fill");
  bar.append(fill);
  const due = el("span", "due");
  button.append(picture("rent"), head, bar, due);
  const card = el("div", "card");
  const survived = el("p", "record");
  const evictions = el("p", "record");
  card.append(el("p", "stakes", "Taken at 12am every Monday. If he's short, they're evicted. Only he can earn it."), survived, evictions);
  item.append(button, card);
  return {
    item,
    show(state: WorldState, clock: Clock | undefined): void {
      const msLeft = clock ? clock.rentDueAt - state.time : null;
      // Anything over the rent is his: his coins are right above.
      const has = Math.min(state.coins, rent);
      const words = rentWords(state.coins, msLeft, visuals);
      item.classList.remove("good", "warning", "bad");
      item.classList.add(rentBand(state.coins, msLeft, visuals));
      value.textContent = `${has} / ${rent}`;
      fill.style.width = `${(has / rent) * 100}%`;
      due.replaceChildren(...words.flatMap((part, i) => [i > 0 ? " " : "", el("span", "part", part)]));
      button.setAttribute("aria-label", `Rent: ${has} of ${rent} coins. ${words.join(" ")}`);
      survived.textContent = `Weeks survived: ${state.record.weeksSurvived}`;
      evictions.textContent = `Evictions: ${state.record.evictions}`;
    },
  };
}

export interface TopDisplay {
  /** Top left: how he is. */
  readonly needs: HTMLElement;
  /** Top right: what he has, and the rent he needs it for. */
  readonly counts: HTMLElement;
  /** Shows a world state, and adds its needs to the little lines. The clock says when the rent is due. */
  show(state: WorldState, clock?: Clock): void;
}

export function createTopDisplay(visuals: Visuals): TopDisplay {
  const { windowMs, sampleLimit } = visuals.stats;
  const samples = createNeedSamples({ windowMs, limit: sampleLimit });
  const needs = el("ul", "needs");
  needs.setAttribute("aria-label", "How Mando is");
  const gauges = NEEDS.map(([need, icon]) => ({ need, gauge: needGauge(need, icon, visuals) }));
  needs.append(...gauges.map(({ gauge }) => gauge.item));
  const counts = el("ul", "counts");
  counts.setAttribute("aria-label", "What Mando has, and the rent");
  const counters = COUNTS.map(({ key, label, read }) => ({ read, counter: counter(key, label) }));
  const rent = rentTag(visuals);
  // The rent shows under the numbers but comes before them here, so a change floating off his coins is drawn over it.
  counts.append(rent.item, ...counters.map(({ counter }) => counter.item));
  return {
    needs,
    counts,
    show(state, clock) {
      const { time, mando } = state;
      samples.add(time, mando.needs);
      for (const { need, gauge } of gauges) gauge.show(time, mando.needs[need], samples.list());
      for (const { read, counter } of counters) counter.show(read(state));
      rent.show(state, clock);
    },
  };
}

/**
 * Puts the display on the page, just under the layer of bubbles, so what
 * they say is never hidden by it. It follows every update from the source.
 */
export function addTopDisplay(bubbleLayer: HTMLElement, source: WorldSource, visuals: Visuals): TopDisplay {
  const display = createTopDisplay(visuals);
  bubbleLayer.before(display.needs, display.counts);
  source.subscribe(({ state, clock }) => display.show(state, clock));
  return display;
}
