// How Kimi feels about Mando, night by night: the score, its five parts, and
// what she answered. It's part of the author's page (workshop/author-page.ts),
// so it's plain HTML and SVG without any script.

import { MOOD_MEASURES, MOST_POINTS, type Mood, type MoodAnswer, type MoodMeasure } from "@kimi-mando/agents";
import { DIALS, toSydneyTime } from "@kimi-mando/sim";
import { safeText } from "../safe-text";
import { SERVER_SETTINGS } from "../settings";
import type { MoodNight } from "./mood-file";

/** The two lines in every chart, in the order they're drawn: she comes last, on top. */
const LINES = [
  { key: "recentOnly", name: "Only recent memories" },
  { key: "kimi", name: "All her memories" },
] as const;

const DAY_MS = 24 * 60 * 60_000;

/** How a chart is laid out, in its own units. */
interface Layout {
  readonly width: number;
  readonly height: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  /** Up to this many nights, each gets a dot. With more they'd run into each other. */
  readonly mostDots: number;
}
const BIG: Layout = { width: 360, height: 190, left: 28, right: 10, top: 10, bottom: 22, mostDots: 31 };
const SMALL: Layout = { width: 170, height: 90, left: 14, right: 8, top: 8, bottom: 8, mostDots: 10 };

export const MOOD_STYLE = `
:root { --kimi: #257de0; --recentOnly: #f47230; }
@media (prefers-color-scheme: dark) { :root { --kimi: #338ced; --recentOnly: #e76624; } }
.score { font-size: 2.6rem; font-weight: 600; line-height: 1.1; } .score small { font-size: 1rem; font-weight: 400; }
svg { display: block; width: 100%; height: auto; }
svg text { font: 11px system-ui, sans-serif; fill: currentColor; opacity: .75; }
svg .grid { stroke: #8884; stroke-width: 1; }
path.kimi, path.recentOnly { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
path.kimi { stroke: var(--kimi); } path.recentOnly { stroke: var(--recentOnly); }
circle { stroke: Canvas; stroke-width: 2; paint-order: stroke; } circle.kimi { fill: var(--kimi); } circle.recentOnly { fill: var(--recentOnly); }
.night { fill: transparent; } .night:hover { fill: #8882; }
.legend { display: flex; flex-wrap: wrap; gap: .25rem 1.25rem; margin: .5rem 0; font-size: .9rem; }
.legend i { display: inline-block; width: 1rem; height: .25rem; border-radius: 1rem; margin-right: .4rem; vertical-align: middle; }
.parts { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; } .parts h3 { font-size: 1rem; }
details { margin: .5rem 0; } summary { min-height: 2rem; cursor: pointer; } dt { margin-top: .6rem; font-weight: 600; } dd { margin: 0; }
`;

/** "Thu 24 Dec". Two in the morning in London is always the same day in Sydney. */
const dayName = (date: string): string => toSydneyTime(Date.parse(`${date}T02:00:00Z`)).label.split(" ").slice(0, 3).join(" ");
const dayNumber = (date: string): number => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
const round = (value: number): number => Math.round(value * 10) / 10;

/** What a chart shows of a night: a number from all the times she was asked. */
type Value = (moods: readonly Mood[]) => number | undefined;

const average = (numbers: readonly number[]): number | undefined => (numbers.length === 0 ? undefined : numbers.reduce((sum, number) => sum + number, 0) / numbers.length);

const scoreOf: Value = (moods) => {
  const score = average(moods.map(({ score }) => score));
  return score === undefined ? undefined : Math.round(score);
};

const answersTo = (measure: MoodMeasure, moods: readonly Mood[]): readonly MoodAnswer[] => moods.flatMap(({ answers }) => answers.filter((answer) => answer.measure === measure));

const pointsFor = (measure: MoodMeasure): Value => (moods) => {
  const points = average(answersTo(measure, moods).map(({ points }) => points));
  return points === undefined ? undefined : round(points);
};

/** One line, broken wherever a night is missing, and its dots. */
function line(name: (typeof LINES)[number]["key"], nights: readonly MoodNight[], value: Value, x: (date: string) => number, y: (value: number) => number, mostDots: number): string {
  const stretches: { readonly day: number; readonly at: string }[][] = [];
  for (const night of nights) {
    const height = value(night[name]);
    if (height === undefined) continue;
    const point = { day: dayNumber(night.date), at: `${round(x(night.date))} ${round(y(height))}` };
    const current = stretches.at(-1);
    if (current !== undefined && current.at(-1)?.day === point.day - 1) current.push(point);
    else stretches.push([point]);
  }
  const paths = stretches.filter(({ length }) => length > 1).map((points) => `<path class="${name}" d="M${points.map(({ at }) => at).join("L")}"/>`);
  // A night on its own has no line, so it always gets a dot; so does the last one.
  const dotted = nights.length <= mostDots ? stretches.flat() : [...stretches.filter(({ length }) => length === 1).flat(), ...(stretches.at(-1) ?? []).slice(1).slice(-1)];
  const dots = dotted.map(({ at }) => `<circle class="${name}" cx="${at.split(" ")[0]}" cy="${at.split(" ")[1]}" r="4"/>`);
  return [...paths, ...dots].join("");
}

function chart(nights: readonly MoodNight[], value: Value, most: number, ticks: readonly number[], layout: Layout, label: string): string {
  const { width, height, left, right, top, bottom } = layout;
  const [first = "", last = ""] = [nights[0]?.date, nights.at(-1)?.date];
  const days = dayNumber(last) - dayNumber(first);
  const room = width - left - right;
  const x = (date: string): number => (days === 0 ? left + room / 2 : left + (room * (dayNumber(date) - dayNumber(first))) / days);
  const y = (points: number): number => top + (height - top - bottom) * (1 - points / most);
  const grid = ticks.map((tick) => `<line class="grid" x1="${left}" x2="${width - right}" y1="${round(y(tick))}" y2="${round(y(tick))}"/><text x="${left - 5}" y="${round(y(tick)) + 4}" text-anchor="end">${tick}</text>`).join("");
  const dates = bottom < 20 ? "" : days === 0
    ? `<text x="${left + room / 2}" y="${height - 5}" text-anchor="middle">${dayName(first)}</text>`
    : `<text x="${left}" y="${height - 5}">${dayName(first)}</text><text x="${width - right}" y="${height - 5}" text-anchor="end">${dayName(last)}</text>`;
  // A strip over each night: pointing at it says the numbers.
  const strip = days === 0 ? room : room / days;
  const strips = nights.map((night) => {
    const words = [...LINES].reverse().map(({ key, name }) => `${name}: ${value(night[key]) ?? "no answer"}`);
    return `<rect class="night" x="${round(x(night.date) - strip / 2)}" y="0" width="${round(strip)}" height="${height - bottom}"><title>${[dayName(night.date), ...words].join("\n")}</title></rect>`;
  });
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">${grid}${dates}${LINES.map(({ key }) => line(key, nights, value, x, y, layout.mostDots)).join("")}${strips.join("")}</svg>`;
}

/** What her long-term memories do to the score, for the last night. */
function difference(night: MoodNight): string {
  const [kimi, recentOnly] = [scoreOf(night.kimi), scoreOf(night.recentOnly)];
  if (kimi === undefined || recentOnly === undefined) return "";
  const more = kimi - recentOnly;
  const how = more === 0 ? "the same as" : `${Math.abs(more)} ${more < 0 ? "lower" : "higher"} than`;
  return `<p>That's ${how} a copy of her with only her recent memories (${recentOnly}).</p>`;
}

/** One question, and what she answered each time that night. */
function writtenQuestion(measure: MoodMeasure, moods: readonly Mood[]): string {
  const answers = answersTo(measure, moods);
  if (answers[0] === undefined) return "";
  const said = answers.map(({ answer, points, why }) => `<dd>${safeText(answer)} <span class="small">(${points})${why === "" ? "" : ` “${safeText(why)}”`}</span></dd>`);
  return `<dt>${safeText(answers[0].question)} <span class="small">(${measure}: ${pointsFor(measure)(moods)} of ${MOST_POINTS})</span></dt>${said.join("")}`;
}

function written(name: string, moods: readonly Mood[]): string {
  const score = scoreOf(moods);
  if (score === undefined) return `<h3>${name}</h3>\n<p>No usable answer.</p>`;
  const times = `<p class="small">${moods.length} usable answer${moods.length === 1 ? "" : "s"}: ${moods.map((mood) => mood.score).join(", ")}.</p>\n`;
  return `<h3>${name}: ${score}</h3>\n${times}<dl>${MOOD_MEASURES.map((measure) => writtenQuestion(measure, moods)).join("")}</dl>`;
}

/** One night, to open: all her answers, and then the copy's. */
const nightBlock = (night: MoodNight): string =>
  `<details><summary>${dayName(night.date)}: ${scoreOf(night.kimi) ?? "no answer"}</summary>\n${[...LINES].reverse().map(({ key, name }) => written(name, night[key])).join("\n")}\n</details>`;

/** The page without what's around it. */
export function moodBody(nights: readonly MoodNight[]): string {
  if (nights.length === 0) return "<p>Nothing yet. She's asked every night at midnight, Sydney time.</p>";
  const latest = nights.findLast(({ kimi }) => kimi.length > 0);
  const legend = `<p class="legend">${[...LINES].reverse().map(({ key, name }) => `<span><i style="background: var(--${key})"></i>${name}</span>`).join("")}</p>`;
  const parts = MOOD_MEASURES.map((measure) => `<section><h3>${measure}</h3>${chart(nights, pointsFor(measure), MOST_POINTS, [0, MOST_POINTS], SMALL, `${measure} over time`)}</section>`);
  return [
    latest !== undefined ? `<p class="score">${scoreOf(latest.kimi)} <small>out of 100 on ${dayName(latest.date)}</small></p>\n${difference(latest)}` : "",
    `<p class="small">How she feels about Mando: 100 is close and trusting, 0 is deeply resentful. She's asked ${DIALS.mood.timesANight} times a night, and the score is the average of her usable answers. One night still says little, so look at how it goes over weeks.</p>`,
    legend,
    chart(nights, scoreOf, 100, [0, 50, 100], BIG, "Her score over time"),
    `<h2>The five parts</h2>\n<div class="parts">${parts.join("\n")}</div>`,
    `<h2>What she answered</h2>\n${nights.slice(-SERVER_SETTINGS.mood.nightsWrittenOut).reverse().map(nightBlock).join("\n")}`,
  ].filter((block) => block !== "").join("\n");
}
