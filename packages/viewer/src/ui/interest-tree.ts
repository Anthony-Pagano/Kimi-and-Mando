// Where each topic goes on the map of his interests: which hangs from which,
// how big its dot is, and the place of every row and line. Only arithmetic,
// nothing is drawn here (that's interest-map.ts), so it's easy to test.
//
// Every topic gets a row of its own. What grew out of it comes right under it,
// a step further in, like the folders in a file list. That way a name always
// has room, with one topic or with hundreds, on a phone too.

import type { MapTopic } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { STANDINGS, standingOf } from "./interest-words";

/** A topic in its tree. */
export interface Branch {
  readonly topic: MapTopic;
  /** How many topics it is away from the first of its tree. */
  readonly depth: number;
  /** The one it grew out of; null for the first. */
  readonly parent: MapTopic | null;
}

/** The topic this one grew out of, or null if it came by itself. */
function parentOf(topic: MapTopic, byName: ReadonlyMap<string, MapTopic>): MapTopic | null {
  const parent = topic.from === null ? undefined : byName.get(topic.from);
  if (!parent) return null;
  // Should two ever come from each other, neither would hang from a first one, and both would be missing. Then they come by themselves.
  const passed = new Set<MapTopic>();
  for (let above: MapTopic | undefined = parent; above && !passed.has(above); above = above.from === null ? undefined : byName.get(above.from)) {
    if (above === topic) return null;
    passed.add(above);
  }
  return parent;
}

/**
 * The trees, each as its rows from top to bottom. What he's into now comes
 * first: a tree goes by the best thing in it (a hobby, then an interest, and
 * so on), and those alike by age, as the topics come oldest first.
 */
export function treesOf(topics: readonly MapTopic[]): readonly (readonly Branch[])[] {
  const byName = new Map(topics.map((topic) => [topic.name, topic]));
  const parents = new Map(topics.map((topic) => [topic, parentOf(topic, byName)]));
  const grownFrom = new Map<MapTopic | null, MapTopic[]>();
  for (const [topic, parent] of parents) grownFrom.set(parent, [...(grownFrom.get(parent) ?? []), topic]);

  /** A topic and all that grew out of it, and out of that. */
  const rowsFrom = (topic: MapTopic, depth: number): readonly Branch[] => [
    { topic, depth, parent: parents.get(topic) ?? null },
    ...(grownFrom.get(topic) ?? []).flatMap((child) => rowsFrom(child, depth + 1)),
  ];
  const best = (tree: readonly Branch[]): number => Math.min(...tree.map(({ topic }) => STANDINGS.indexOf(standingOf(topic))));
  return (grownFrom.get(null) ?? [])
    .map((first) => rowsFrom(first, 0))
    .map((tree) => ({ tree, best: best(tree) }))
    .sort((a, b) => a.best - b.best)
    .map(({ tree }) => tree);
}

/** The radius of a topic's dot. Its area goes with how often he looked it up, as that's what the eye compares. */
export function dotRadius(times: number, { map: { dot } }: Visuals): number {
  const share = Math.min(1, Math.max(0, (times - 1) / (dot.fullAt - 1)));
  return Math.sqrt(dot.least ** 2 + share * (dot.most ** 2 - dot.least ** 2));
}

/** A topic's row on the map, in CSS pixels. The middle of its dot is `dot.most` in from its left. */
export interface Place extends Branch {
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

/** A line from the middle of one dot to the middle of one that grew out of it. */
export interface Link {
  readonly x: number;
  readonly y: number;
  readonly toX: number;
  readonly toY: number;
}

export interface MapLayout {
  /** In the order the keyboard goes through them. */
  readonly places: readonly Place[];
  readonly links: readonly Link[];
  readonly width: number;
  readonly height: number;
}

/** Puts all the topics in a space this wide. It gets as tall as it has to, and only wider if a tree is too deep to fit. */
export function layOut(topics: readonly MapTopic[], width: number, visuals: Visuals): MapLayout {
  const { tree: sizes, dot } = visuals.map;
  const { least, most, gap } = sizes.column;
  const trees = treesOf(topics);

  // As many columns as fit, but never more than there are trees.
  const count = Math.max(1, Math.min(trees.length, Math.floor((width + gap) / (least + gap))));
  const wide = Math.min((width - (count - 1) * gap) / count, count === 1 ? Math.max(most, width / 2) : most);
  // All of them together are in the middle.
  const firstLeft = Math.max(0, (width - count * wide - (count - 1) * gap) / 2);
  /** How far down each column is full. */
  const filled: number[] = Array.from({ length: count }, () => 0);

  const places: Place[] = [];
  const links: Link[] = [];
  let right = width;
  for (const tree of trees) {
    // Each tree goes to the column with the most room left.
    const column = filled.indexOf(Math.min(...filled));
    const start = firstLeft + column * (wide + gap);
    const above = filled[column]!;
    const top = above === 0 ? 0 : above + sizes.gap;
    const deepest = Math.max(...tree.map(({ depth }) => depth));
    const room = wide - sizes.nameRoom;
    const step = deepest === 0 ? sizes.indent : Math.max(sizes.indentLeast, Math.min(sizes.indent, room / deepest));
    const end = start + Math.max(wide, deepest * step + sizes.nameRoom);
    right = Math.max(right, end);

    const placed = new Map<MapTopic, Place>();
    tree.forEach((branch, row) => {
      const left = start + branch.depth * step;
      const place = { ...branch, left, top: top + row * sizes.row, width: end - left };
      placed.set(branch.topic, place);
      places.push(place);
      const from = branch.parent && placed.get(branch.parent);
      if (from) links.push({ x: from.left + dot.most, y: from.top + sizes.row / 2, toX: left + dot.most, toY: place.top + sizes.row / 2 });
    });
    filled[column] = top + tree.length * sizes.row;
  }
  return { places, links, width: right, height: Math.max(...filled) };
}
