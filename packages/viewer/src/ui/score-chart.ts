// The small chart on a topic's page: what he gave it each time he looked it
// up, and over that, on its day, what happened to it. Everything on it is also
// in words under it (topic-page.ts).

import type { EpochMs, MapTopic } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { dayWords, markOf, milestoneWords, scoreWords } from "./interest-words";
import { svgPart } from "./top-display";

const DAY_MS = 24 * 60 * 60 * 1000;
/** The best score there is. */
const TOP_SCORE = 10;

/** Which row each mark goes in, so that none covers another: 0 is the lowest. `xs` is where they are, left to right. */
function markRows(xs: readonly number[], apart: number, rows: number): readonly number[] {
  /** Where the last mark of each row is. */
  const last: number[] = [];
  return xs.map((x) => {
    let row = 0;
    while (row < rows - 1 && last[row] !== undefined && x - last[row]! < apart) row++;
    last[row] = x;
    return row;
  });
}

/** Draws it this many CSS pixels wide. `now`: when the map was made. */
export function drawScores(topic: MapTopic, now: EpochMs, width: number, visuals: Visuals): SVGSVGElement {
  const { chart } = visuals.map;
  const { mark } = chart;
  const { timeZone } = visuals.history;
  const { ratings, milestones, status, score } = topic;
  const over = status === "faded" || status === "dropped";
  /** Until when his score counts: now, or the moment it left his list. */
  const until = (over && milestones.findLast(({ type }) => type === status)?.at) || now;

  // From left to right is time: from the first thing that happened until now.
  const first = Math.min(now - chart.leastDays * DAY_MS, ...ratings.map(({ at }) => at), ...milestones.map(({ at }) => at));
  const right = width - chart.right;
  const xOf = (at: EpochMs): number => chart.left + ((at - first) / (now - first)) * (right - chart.left);

  // Over the scores there are as many rows of marks as it takes.
  const step = mark.radius * 2 + mark.gap;
  const rows = markRows(milestones.map(({ at }) => xOf(at)), step, mark.rows);
  const top = (milestones.length === 0 ? 0 : (Math.max(...rows) + 1) * step) + chart.dot + chart.ring;
  const bottom = top + chart.height;
  const height = bottom + chart.bottom;
  const yOf = (value: number): number => bottom - (value / TOP_SCORE) * chart.height;

  const scores = ratings.map((rating) => scoreWords(rating.score)).join(", ");
  const svg = svgPart("svg", {
    class: "scores",
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
    "aria-label": `His scores for ${topic.name} out of 10: ${scores}, and ${scoreWords(score)} ${over ? "in the end" : "by now"}`,
  });
  // Behind it all: the lines for 0, 5 and 10, and from when until when it is.
  for (const value of chart.grid) {
    const y = yOf(value);
    svg.append(
      svgPart("line", { class: "grid", x1: chart.left, x2: right, y1: y, y2: y }),
      svgPart("text", { x: chart.left - chart.dot - chart.ring, y, "text-anchor": "end", "dominant-baseline": "central" }, String(value)),
    );
  }
  svg.append(svgPart("text", { x: chart.left, y: height, dy: "-0.3em" }, dayWords(first, now, timeZone)), svgPart("text", { x: right, y: height, dy: "-0.3em", "text-anchor": "end" }, "now"));

  // What happened: a thin line down its day, with its sign at the top.
  milestones.forEach((milestone, index) => {
    const { sign, standing } = markOf(milestone);
    const x = xOf(milestone.at);
    const y = top - chart.dot - chart.ring - step * rows[index]! - mark.gap - mark.radius;
    const group = svgPart("g", { class: `mark ${standing}` });
    group.append(
      svgPart("title", {}, `${dayWords(milestone.at, now, timeZone)}: ${milestoneWords(milestone)}`),
      svgPart("line", { x1: x, x2: x, y1: y + mark.radius, y2: bottom }),
      svgPart("circle", { class: "sign", cx: x, cy: y, r: mark.radius - mark.line / 2, "stroke-width": mark.line }),
      svgPart("text", { x, y, "text-anchor": "middle", "dominant-baseline": "central" }, sign),
    );
    svg.append(group);
  });

  // His scores, and from the last one a dashed line to what's left of it: an interest he leaves alone fades.
  svg.append(svgPart("polyline", { points: ratings.map((rating) => `${xOf(rating.at)},${yOf(rating.score)}`).join(" "), "stroke-width": chart.line }));
  const last = ratings.at(-1);
  if (last && until > last.at) svg.append(svgPart("line", { class: "since", x1: xOf(last.at), y1: yOf(last.score), x2: xOf(until), y2: yOf(score), "stroke-width": chart.line }));
  for (const rating of ratings) {
    const place = { cx: xOf(rating.at), cy: yOf(rating.score) };
    const group = svgPart("g", {});
    group.append(
      svgPart("title", {}, `${dayWords(rating.at, now, timeZone)}: ${scoreWords(rating.score)} out of 10`),
      // A dot is small to point at: there's a bigger one round it that isn't seen.
      svgPart("circle", { class: "touch", ...place, r: chart.touch }),
      svgPart("circle", { class: "score", ...place, r: chart.dot, "stroke-width": chart.ring }),
    );
    svg.append(group);
  }
  return svg;
}
