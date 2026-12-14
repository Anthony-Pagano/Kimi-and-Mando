// The map itself: every topic he ever looked up as a row with a dot, and
// lines from each to what grew out of it. Where they go is worked out in
// interest-tree.ts; this makes the page's elements. The rows are real buttons
// over one drawing with the lines, so names can be cut off with "…" and the
// keyboard and screen readers know what to do with them.
//
// The names are the AI's: they're only ever set as plain text.

import type { InterestMap } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { dotRadius, layOut, type Link, type Place } from "./interest-tree";
import { STANDING_WORDS, standingOf, STANDINGS } from "./interest-words";
import { el, svgPart } from "./top-display";

/** The line from a dot down, and round the bend to the one that grew out of it. */
function linePath({ x, y, toX, toY }: Link, bend: number): string {
  const round = Math.min(bend, toX - x);
  return `M${x} ${y}V${toY - round}Q${x} ${toY} ${x + round} ${toY}H${toX}`;
}

/** What the colours mean, and how many topics there are of each. */
function drawKey({ topics }: InterestMap): HTMLElement {
  const key = el("ul", "key");
  for (const standing of STANDINGS) {
    const item = el("li", standing);
    const { word, means } = STANDING_WORDS[standing];
    item.title = means;
    item.append(el("span", "dot"), `${word} `, el("b", "", String(topics.filter((topic) => standingOf(topic) === standing).length)));
    key.append(item);
  }
  return key;
}

/** One topic's row. */
function drawRow({ topic, depth, left, top, width }: Place, visuals: Visuals): HTMLButtonElement {
  const standing = standingOf(topic);
  const { word } = STANDING_WORDS[standing];
  const times = topic.ratings.length;
  const row = el("button", `topic ${standing}`);
  row.type = "button";
  row.dataset.topic = topic.name;
  row.setAttribute("role", "treeitem");
  row.setAttribute("aria-level", String(depth + 1));
  row.setAttribute(
    "aria-label",
    `${topic.name}: ${word.toLowerCase()}${topic.hobby ? `, level ${topic.hobby.level}` : ""}, looked up ${times === 1 ? "once" : `${times} times`}${topic.from === null ? "" : `, grew out of ${topic.from}`}`,
  );
  Object.assign(row.style, { left: `${left}px`, top: `${top}px`, width: `${width}px` });

  const place = el("span", "place");
  const dot = el("span", "dot");
  dot.style.width = dot.style.height = `${2 * dotRadius(times, visuals)}px`;
  place.append(dot);
  if (topic.hobby) place.append(el("span", "badge", String(topic.hobby.level)));
  const words = el("span", "words");
  words.append(el("span", "name", topic.name), el("span", "standing", topic.hobby ? `${word} · ${topic.hobby.levelName}` : word));
  row.append(place, words);
  return row;
}

/** Has the Tab key stop at one row only, and the arrow keys go on from there: with hundreds of topics nobody wants to press Tab for each. */
function listenForKeys(tree: HTMLElement, places: readonly Place[], rows: readonly HTMLButtonElement[]): void {
  rows.forEach((row, index) => (row.tabIndex = index === 0 ? 0 : -1));
  tree.addEventListener("focusin", (event) => {
    for (const row of rows) row.tabIndex = row === event.target ? 0 : -1;
  });
  /** Which row a key goes to from this one; undefined if it isn't one of these keys, or there's none. */
  const goesTo = (key: string, from: number): number | undefined => {
    switch (key) {
      case "ArrowDown":
        return from + 1;
      case "ArrowUp":
        return from - 1;
      case "ArrowLeft":
        return places.findIndex(({ topic }) => topic === places[from]!.parent);
      case "ArrowRight":
        // What grew out of it starts right under it.
        return places[from + 1]?.parent === places[from]!.topic ? from + 1 : undefined;
      case "Home":
        return 0;
      case "End":
        return rows.length - 1;
      default:
        return undefined;
    }
  };
  tree.addEventListener("keydown", (event) => {
    const next = rows[goesTo(event.key, rows.indexOf(event.target as HTMLButtonElement)) ?? -1];
    if (!next) return;
    // Or the page would scroll as well.
    event.preventDefault();
    next.focus();
  });
}

/** Draws the map in a space this wide (CSS pixels). `open` is called with a topic's name when it's clicked. */
export function drawMap(map: InterestMap, width: number, visuals: Visuals, open: (name: string) => void): HTMLElement {
  const element = el("div", "map");
  if (map.topics.length === 0) {
    element.append(el("p", "note", "He hasn't looked anything up yet. Come back in a day or so."));
    return element;
  }
  const layout = layOut(map.topics, width, visuals);
  const tree = el("div", "tree");
  tree.setAttribute("role", "tree");
  tree.setAttribute("aria-label", "Everything he looked up");
  Object.assign(tree.style, { width: `${layout.width}px`, height: `${layout.height}px` });
  const lines = svgPart("svg", { width: layout.width, height: layout.height, "aria-hidden": "true" });
  lines.append(svgPart("path", { d: layout.links.map((link) => linePath(link, visuals.map.tree.bend)).join(""), "stroke-width": visuals.map.tree.line }));
  const rows = layout.places.map((place) => drawRow(place, visuals));
  rows.forEach((row, index) => row.addEventListener("click", () => open(layout.places[index]!.topic.name)));
  tree.append(lines, ...rows);
  listenForKeys(tree, layout.places, rows);
  element.append(drawKey(map), el("p", "hint", "Each hangs from what it grew out of. The bigger the dot, the more often he looked it up."), tree);
  return element;
}
