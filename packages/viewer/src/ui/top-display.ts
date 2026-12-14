// The display along the top of the window, like a game's: how Mando is, as
// four little pictures with a bar each (top left), and his coins and
// followers (top right). A full bar is always good, and the picture of a bad
// one rocks. Clicking one (or pointing at it) says how he feels about it, its
// number, and the last game day as a graph.
//
// Under his coins is what they're for: the rent, as a bar that fills with
// them, how much is missing and how long is left. Its card says what happens
// if he's short.
//
// It only shows what each update's world state says; the one thing it keeps
// is the needs it has been shown, for the graphs. The pictures are made
// by blender/build_icons.py; colours and sizes come from VISUALS.stats
// (through theme.ts and ui.css).

import type { Clock, EpochMs, Needs, WorldState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { Jump, NeedSample, WorldSource } from "../data/feed";
import { createNeedSamples } from "./need-samples";
import { evictedWords, rentBand, rentWords } from "./rent-words";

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

const HOUR_MS = 60 * 60 * 1000;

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

/** Where on a need's graph a value is, from the top: an empty bar is on the bottom line, a full one on the top line. */
function heightOf(full: number, { stats: { trend } }: Visuals): number {
  // Half the dot is kept clear above and on the right, so it isn't cut off.
  const top = trend.dotRadius + trend.ring;
  return top + (1 - full / 100) * (trend.height - trend.bottom - top);
}

/**
 * Where each sample sits on a need's graph, as SVG points "x,y". Left is a
 * game day ago, right is now.
 */
export function trendPoints(samples: readonly NeedSample[], need: keyof Needs, now: number, visuals: Visuals): string {
  const { windowMs, trend } = visuals.stats;
  const plotWidth = trend.width - trend.left - trend.dotRadius - trend.ring;
  return samples
    .map(({ at, needs }) => {
      const x = trend.left + ((at - (now - windowMs)) / windowMs) * plotWidth;
      return `${x},${heightOf(fullness(need, needs[need], visuals), visuals)}`;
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

/** A new piece of a drawing, with its attributes. */
export function svgPart<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Readonly<Record<string, string | number>>, text = ""): SVGElementTagNameMap[K] {
  const part = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) part.setAttribute(name, String(value));
  part.textContent = text;
  return part;
}

/** A need's graph over the last game day: the line so far with its colour under it, a dot at now, and faint lines with their numbers behind. */
function trendGraph(need: keyof Needs, visuals: Visuals) {
  const { trend, needs } = visuals.stats;
  const { width, height, left } = trend;
  const right = width - trend.dotRadius - trend.ring;
  const floor = heightOf(0, visuals);
  const svg = svgPart("svg", { class: "trend", width, height, viewBox: `0 0 ${width} ${height}`, role: "img" });
  for (const value of trend.grid) {
    const y = heightOf(value, visuals);
    svg.append(
      svgPart("line", { class: "grid", x1: left, x2: right, y1: y, y2: y }),
      svgPart("text", { x: left - trend.labelGap, y, "text-anchor": "end", "dominant-baseline": "central" }, String(value)),
    );
  }
  const area = svgPart("polygon", {});
  const line = svgPart("polyline", { "stroke-width": trend.lineWidth });
  const dot = svgPart("circle", { r: trend.dotRadius, "stroke-width": trend.ring });
  // With too little before now for a line (a new game, or a server that has only just begun to keep the day), it says why.
  const hint = svgPart("text", { class: "hint", x: (left + right) / 2, y: heightOf(trend.hint.at, visuals), "text-anchor": "middle", "dominant-baseline": "central" });
  const from = svgPart("text", { x: left, y: height - trend.labelLift });
  const to = svgPart("text", { x: right, y: height - trend.labelLift, "text-anchor": "end" });
  svg.append(
    area,
    line,
    dot,
    hint,
    from,
    to,
  );
  return {
    svg,
    /** Draws the line up to `now`. `past`: that's a moment the visitor is looking back at. */
    show(now: number, samples: readonly NeedSample[], past: boolean): void {
      hint.textContent = past ? "Nothing kept from before this" : "Fills in as you watch";
      from.textContent = past ? "24 h before" : "24 h ago";
      to.textContent = past ? "then" : "now";
      const points = trendPoints(samples, need, now, visuals);
      const all = points.split(" ");
      // The dot sits on the newest point (the last one, at the right edge).
      const [x = "0", y = "0"] = (all.at(-1) ?? "").split(",");
      const [firstX = "0"] = (all[0] ?? "").split(",");
      line.setAttribute("points", points);
      area.setAttribute("points", `${firstX},${floor} ${points} ${x},${floor}`);
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
      const hours = (now - (samples[0]?.at ?? now)) / HOUR_MS;
      hint.style.display = hours >= trend.hint.underHours ? "none" : "";
      const values = samples.map((sample) => Math.round(fullness(need, sample.needs[need], visuals)));
      svg.setAttribute("aria-label", `${needs[need].label} over the last ${Math.max(1, Math.round(hours))} game hours: between ${Math.min(...values)} and ${Math.max(...values)}`);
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

/** One need: its picture on the end of its bar, and a card that opens under it: how he feels about it, its number and its graph. */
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
  const graph = trendGraph(need, visuals);
  card.append(head, graph.svg);
  item.append(button, card);

  return {
    item,
    show(now: number, current: number, samples: readonly NeedSample[], past: boolean): void {
      const full = fullness(need, current, visuals);
      const words = needFeeling(need, current, visuals);
      item.classList.remove("good", "warning", "bad");
      item.classList.add(needBand(need, current, visuals));
      fill.style.width = `${full}%`;
      feeling.textContent = words;
      value.textContent = String(Math.round(full));
      button.setAttribute("aria-label", `${label}: ${Math.round(full)} out of 100${words && `, ${words}`}`);
      graph.show(now, samples, past);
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
    /** `jumped`: the visitor has gone to another moment, so a different number isn't a change. */
    show(now: number, jumped: boolean): void {
      if (jumped) {
        last = null;
        item.querySelector(".change")?.remove();
      }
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

const minuteOf = (time: EpochMs): number => Math.floor(time / 60_000);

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
  /** The latest world, and the minute the time left was last worked out for. */
  let latest: { readonly state: WorldState; readonly clock: Clock | undefined; minute: number } | null = null;
  return {
    item,
    /** The time left goes by the game time on show, which runs on between updates. */
    at(time: EpochMs | null): void {
      if (time !== null && latest && minuteOf(time) !== latest.minute) this.show(latest.state, latest.clock, time);
    },
    show(state: WorldState, clock: Clock | undefined, time: EpochMs = state.time): void {
      latest = { state, clock, minute: minuteOf(time) };
      const msLeft = clock ? clock.rentDueAt - time : null;
      // Anything over the rent is his: his coins are right above.
      const has = Math.min(state.coins, rent);
      const evicted = evictedWords(state.mando);
      const words = evicted ?? rentWords(state.coins, msLeft, visuals);
      item.classList.remove("good", "warning", "bad");
      item.classList.add(evicted ? "bad" : rentBand(state.coins, msLeft, visuals));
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
  /** Keeps the time left for the rent in step with the game time on show, the sign's too (call every frame). An update, a jump's too, begins at its own time. */
  at(time: EpochMs | null): void;
  /**
   * Shows a world state, and adds its needs to the graphs. The clock says
   * when the rent is due; `needsBefore` is how his needs went before it, and
   * the graphs start over from that.
   * `jump` says the visitor has gone to this moment.
   */
  show(state: WorldState, clock?: Clock, needsBefore?: readonly NeedSample[], jump?: Jump): void;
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
    show(state, clock, needsBefore, jump) {
      const { time, mando } = state;
      if (needsBefore) {
        // The source's own day takes the place of what this page has seen: it's fuller, and after a new game it's another world's.
        samples.clear();
        for (const { at, needs } of needsBefore) samples.add(at, needs);
      }
      samples.add(time, mando.needs);
      for (const { need, gauge } of gauges) gauge.show(time, mando.needs[need], samples.list(), jump?.to === "past");
      for (const { read, counter } of counters) counter.show(read(state), jump !== undefined);
      rent.show(state, clock);
    },
    at: (time) => rent.at(time),
  };
}

/**
 * Puts the display on the page, just under the layer of bubbles, so what
 * they say is never hidden by it. It follows every update from the source.
 */
export function addTopDisplay(bubbleLayer: HTMLElement, source: WorldSource, visuals: Visuals): TopDisplay {
  const display = createTopDisplay(visuals);
  bubbleLayer.before(display.needs, display.counts);
  source.subscribe(({ state, clock, needsBefore, jump }) => display.show(state, clock, needsBefore, jump));
  return display;
}
