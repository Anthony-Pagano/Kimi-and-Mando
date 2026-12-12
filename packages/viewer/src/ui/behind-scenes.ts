// What's going on behind the scenes, for the author only (`?stats` in the
// address): what Mando is doing and how long it has left, and the numbers he
// doesn't know about, like his fortune. One slim line at the bottom left.
// Visitors don't get it. The rest of how he is is at the top of the window
// (top-display.ts).

import type { WorldState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { WorldSource } from "../data/feed";
import { actionWords, clockTime } from "./describe";
import { el } from "./top-display";

/** Milliseconds in a minute and minutes in an hour: units, not settings. */
const MINUTE_MS = 60 * 1000;
const HOUR_MINUTES = 60;

/** The Sydney date of a moment, "2026-12-09", the way the world writes it. */
function dateIn(at: number, timeZone: string): string {
  // Built from its parts, so it doesn't depend on how a country writes dates.
  const parts = new Intl.DateTimeFormat("en-AU", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(at);
  const part = (type: string): string => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/**
 * The other numbers, in the order shown: a key for the page, a label, and how
 * to read it from the state. They follow one another on the line.
 */
const VALUES: readonly {
  readonly key: string;
  readonly label: string;
  read(state: WorldState, visuals: Visuals): string;
}[] = [
  { key: "belief", label: "Belief", read: (state) => String(Math.round(state.mando.belief)) },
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
    // Prepped meals are some of the meals (Kimi got them ready), so they're said in brackets.
    read: (state) => {
      const { meals, preppedMeals } = state.apartment.fridge;
      return preppedMeals > 0 ? `${meals} (${preppedMeals} prepped)` : String(meals);
    },
  },
];

/** Game time left, rounded up to the minute: "1 h 20 min", "2 h", "45 min". */
export function timeLeft(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / MINUTE_MS));
  const hours = Math.floor(minutes / HOUR_MINUTES);
  const rest = minutes % HOUR_MINUTES;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * Adds the line to the page if the address asks for it (`?stats`), and has
 * it follow every update from the source. Returns null (and adds nothing)
 * otherwise.
 */
export function addBehindScenes(container: HTMLElement, source: WorldSource, address: URLSearchParams, visuals: Visuals): HTMLElement | null {
  if (!address.has("stats")) return null;
  const element = el("section", "behind-scenes");
  element.setAttribute("aria-label", "Behind the scenes");
  const activity = el("p", "activity");
  const list = el("dl", "values");
  const shown = VALUES.map(({ key, label, read }) => {
    const pair = el("div", "pair");
    const value = el("dd", "");
    value.dataset.value = key;
    pair.append(el("dt", "", label), value);
    list.append(pair);
    return { value, read };
  });
  element.append(activity, list);
  container.append(element);
  source.subscribe(({ state }) => {
    const { time, mando } = state;
    const doing = mando.activity ? `${actionWords(mando.activity.action)}, ${timeLeft(mando.activity.endsAt - time)} left` : "idle";
    activity.textContent = `${clockTime(time, visuals.history.timeZone)} · ${doing}`;
    for (const { value, read } of shown) value.textContent = read(state, visuals);
  });
  return element;
}
