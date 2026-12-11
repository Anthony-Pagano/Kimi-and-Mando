// Mando's stats, bottom left, for the author only (`?stats` in the address):
// his four needs as bars, each with a little line of the last game day, what
// he's doing and how long it has left, and the other numbers that drive him.
// It's there to see why he does each action, so visitors don't get it.
//
// It only shows what each update's world state says; the one thing it keeps
// is the needs it has been shown, for the little lines. Colours and sizes
// come from VISUALS.stats (through theme.ts and ui.css).

import type { Needs, WorldState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { WorldSource } from "../data/feed";
import { actionWords, clockTime } from "./describe";
import { createNeedSamples, type NeedSample } from "./need-samples";

/** How good a need is: good, starting to be felt, or bad. */
export type Band = "good" | "warning" | "bad";

/** The needs, in the order the panel lists them. */
const NEEDS = ["hunger", "cleanliness", "energy", "boredom"] as const satisfies readonly (keyof Needs)[];

/** Milliseconds in a minute and minutes in an hour: units, not settings. */
const MINUTE_MS = 60 * 1000;
const HOUR_MINUTES = 60;

/** SVG elements need their own namespace to be drawn. */
const SVG = "http://www.w3.org/2000/svg";

/** The Sydney date of a moment, "2026-12-09", the way the world writes it. */
function dateIn(at: number, timeZone: string): string {
  // Built from its parts, so it doesn't depend on how a country writes dates.
  const parts = new Intl.DateTimeFormat("en-AU", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(at);
  const part = (type: string): string => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/**
 * The other numbers, in the order shown: a key for the page, a label, and how
 * to read it from the state. They sit two to a line; a `wide` one has a line
 * to itself.
 */
const VALUES: readonly {
  readonly key: string;
  readonly label: string;
  readonly wide?: boolean;
  read(state: WorldState, visuals: Visuals): string;
}[] = [
  { key: "belief", label: "Belief", read: (state) => String(Math.round(state.mando.belief)) },
  { key: "coins", label: "Coins", read: (state) => String(state.coins) },
  { key: "followers", label: "Followers", read: (state) => String(state.content.followers) },
  { key: "unpostedVideos", label: "Unposted", read: (state) => String(state.content.unpostedVideos) },
  { key: "mess", label: "Mess", read: (state) => String(Math.round(state.apartment.mess)) },
  {
    key: "shiftsToday",
    label: "Shifts today",
    // The world keeps the count with the date it was for; a count from an
    // earlier day means none yet today.
    read: (state, visuals) => {
      const { date, count } = state.mando.shiftsToday;
      return String(date === dateIn(state.time, visuals.history.timeZone) ? count : 0);
    },
  },
  { key: "kimiPoints", label: "Kimi's points", read: (state) => String(state.kimi.points) },
  { key: "fortune", label: "Fortune", read: (state, visuals) => state.fortune.toFixed(visuals.stats.fortuneDecimals) },
  { key: "weeksSurvived", label: "Weeks survived", read: (state) => String(state.record.weeksSurvived) },
  { key: "evictions", label: "Evictions", read: (state) => String(state.record.evictions) },
  {
    key: "fridgeMeals",
    label: "Fridge meals",
    // Its value can be long, so it comes last and gets a whole line.
    wide: true,
    // Prepped meals are some of the meals (Kimi got them ready), so they're said in brackets.
    read: (state) => {
      const { meals, preppedMeals } = state.apartment.fridge;
      return preppedMeals > 0 ? `${meals} (${preppedMeals} prepped)` : String(meals);
    },
  },
];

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

/** Game time left, rounded up to the minute: "1 h 20 min", "2 h", "45 min". */
export function timeLeft(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / MINUTE_MS));
  const hours = Math.floor(minutes / HOUR_MINUTES);
  const rest = minutes % HOUR_MINUTES;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * Where each sample sits on a need's little line, as SVG points "x,y". Left
 * is a game day ago, right is now; the bottom is 0 and the top 100. The dot's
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
      const y = pad + (1 - clampPercent(needs[need]) / 100) * plotHeight;
      return `${x},${y}`;
    })
    .join(" ");
}

/** Keeps a value inside 0 to 100, so a bar or line can't spill out of its box. */
const clampPercent = (value: number): number => Math.min(100, Math.max(0, value));

/** A new page element with a class and, optionally, its text. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

/** One need's row: its name, number and feeling, then its bar and little line. */
function needRow(need: keyof Needs, visuals: Visuals) {
  const { trend } = visuals.stats;
  const row = el("li", "need");
  row.dataset.need = need;
  const value = el("span", "value");
  const feeling = el("span", "feeling");
  const head = el("div", "head");
  head.append(el("span", "name", visuals.stats.needs[need].label), feeling, value);
  // The bar: a track the full width, filled as far as the value.
  const bar = el("div", "bar");
  const fill = el("div", "fill");
  bar.append(fill);
  // The little line: a faint box for the whole game day (so a line that has
  // only just started shows how much is still to come), a polyline through
  // the samples, and a dot at now.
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
  row.append(head, bar, svg);

  return {
    row,
    show(now: number, current: number, samples: readonly NeedSample[]): void {
      const band = needBand(need, current, visuals);
      row.classList.remove("good", "warning", "bad");
      row.classList.add(band);
      value.textContent = String(Math.round(current));
      feeling.textContent = needFeeling(need, current, visuals);
      fill.style.width = `${clampPercent(current)}%`;
      const points = trendPoints(samples, need, now, visuals);
      line.setAttribute("points", points);
      // The dot sits on the newest point (the last one, at the right edge).
      const [x = "0", y = "0"] = (points.split(" ").at(-1) ?? "").split(",");
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
    },
  };
}

export interface StatsPanel {
  readonly element: HTMLElement;
  /** Shows a world state, and adds its needs to the little lines. */
  show(state: WorldState): void;
}

export function createStatsPanel(visuals: Visuals): StatsPanel {
  const { windowMs, sampleLimit } = visuals.stats;
  const samples = createNeedSamples({ windowMs, limit: sampleLimit });

  const element = el("section", "stats");
  element.setAttribute("aria-label", "Mando's stats");
  const title = el("h2", "title", "Mando");
  const activity = el("p", "activity");
  const needs = el("ul", "needs");
  const rows = NEEDS.map((need) => needRow(need, visuals));
  needs.append(...rows.map(({ row }) => row));
  const values = el("dl", "values");
  const shown = new Map<string, HTMLElement>();
  for (const { key, label, wide } of VALUES) {
    const value = el("dd", wide ? "wide" : "");
    value.dataset.value = key;
    shown.set(key, value);
    values.append(el("dt", "", label), value);
  }
  element.append(title, activity, needs, values);

  return {
    element,
    show(state) {
      const { time, mando } = state;
      samples.add(time, mando.needs);
      title.textContent = `Mando · ${clockTime(time, visuals.history.timeZone)}`;
      if (mando.activity) {
        const words = actionWords(mando.activity.action);
        const name = words.charAt(0).toUpperCase() + words.slice(1);
        activity.textContent = `${name} · ${timeLeft(mando.activity.endsAt - time)} left`;
      } else {
        activity.textContent = "Idle";
      }
      for (const [index, need] of NEEDS.entries()) rows[index]!.show(time, mando.needs[need], samples.list());
      for (const { key, read } of VALUES) shown.get(key)!.textContent = read(state, visuals);
    },
  };
}

/**
 * Adds the stats panel to the page if the address asks for it (`?stats`),
 * and has it follow every update from the source. Returns null (and adds
 * nothing) otherwise.
 */
export function addStatsPanel(container: HTMLElement, source: WorldSource, address: URLSearchParams, visuals: Visuals): StatsPanel | null {
  if (!address.has("stats")) return null;
  const panel = createStatsPanel(visuals);
  container.appendChild(panel.element);
  source.subscribe(({ state }) => panel.show(state));
  return panel;
}
