import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { dotRadius, layOut, treesOf } from "./interest-tree";
import { manyTopics, topic } from "./test-interests";

const { tree, dot } = VISUALS.map;
const names = (topics: Parameters<typeof treesOf>[0]) => treesOf(topics).map((branches) => branches.map(({ topic: { name }, depth }) => `${"-".repeat(depth)}${name}`));

describe("which topic hangs from which", () => {
  it("is a tree for each topic that came by itself, with what grew out of it right under it", () => {
    const topics = [topic("locks"), topic("surfing"), topic("keys", { from: "locks" }), topic("ships", { from: "keys" }), topic("safes", { from: "locks" })];
    expect(names(topics)).toEqual([["locks", "-keys", "--ships", "-safes"], ["surfing"]]);
  });

  it("puts what he's into first: a tree goes by the best thing in it, then by age", () => {
    const hobby = { since: 0, level: 1, levelName: "Curious", points: 10, nextAt: 60 };
    const topics = [topic("tax"), topic("bread", { status: "dropped" }), topic("skating", { status: "faded" }), topic("stars", { status: "interest" }), topic("wood"), topic("bonsai", { from: "wood", status: "interest", hobby }), topic("cats")];
    expect(names(topics).map(([first]) => first)).toEqual(["wood", "stars", "skating", "bread", "tax", "cats"]);
  });

  it("loses no topic, even if where it came from is missing or goes round in a circle", () => {
    const topics = [topic("lost", { from: "nobody knows" }), topic("egg", { from: "chicken" }), topic("chicken", { from: "egg" }), topic("me", { from: "me" })];
    expect(names(topics).flat().map((name) => name.replace(/-/g, "")).sort()).toEqual(["chicken", "egg", "lost", "me"]);
  });
});

describe("how big a topic's dot is", () => {
  it("grows with how often he looked it up, up to a limit", () => {
    expect(dotRadius(1, VISUALS)).toBe(dot.least);
    expect(dotRadius(5, VISUALS)).toBeGreaterThan(dotRadius(2, VISUALS));
    expect(dotRadius(dot.fullAt, VISUALS)).toBe(dot.most);
    expect(dotRadius(dot.fullAt * 10, VISUALS)).toBe(dot.most);
    // Never looked up at all shouldn't happen, but there's still a dot.
    expect(dotRadius(0, VISUALS)).toBe(dot.least);
  });
});

describe("where everything goes", () => {
  const PHONE = 343;
  const DESKTOP = 1030;

  it("keeps one topic inside the sheet, with no lines", () => {
    for (const width of [PHONE, DESKTOP]) {
      const { places, links, height } = layOut([topic("stars")], width, VISUALS);
      expect(places).toHaveLength(1);
      expect(links).toEqual([]);
      expect(height).toBe(tree.row);
      expect(places[0]!.left).toBeGreaterThanOrEqual(0);
      expect(places[0]!.left + places[0]!.width).toBeLessThanOrEqual(width);
    }
  });

  it("puts 300 topics on a phone under one another and on a desktop in columns, none over another", () => {
    for (const [width, columns] of [[PHONE, 1], [DESKTOP, 3]] as const) {
      const { places, links, width: used, height } = layOut(manyTopics(300), width, VISUALS);
      expect(places).toHaveLength(300);
      expect(links).toHaveLength(200);
      expect(used).toBe(width);
      const rights = new Set(places.map((place) => Math.round(place.left + place.width)));
      expect(rights.size).toBe(columns);
      for (const place of places) {
        expect(place.left).toBeGreaterThanOrEqual(0);
        expect(place.left + place.width).toBeLessThanOrEqual(width + 0.001);
        expect(place.width).toBeGreaterThanOrEqual(tree.nameRoom);
        expect(place.top + tree.row).toBeLessThanOrEqual(height);
      }
      // In the same column no two rows share a place.
      const rows = places.map((place) => `${Math.round(place.left + place.width)} ${place.top}`);
      expect(new Set(rows).size).toBe(300);
    }
  });

  it("makes the steps of a deep tree smaller on a phone, and past that scrolls sideways", () => {
    const chain = (length: number) => Array.from({ length }, (_, index) => topic(`${index}`, { from: index === 0 ? null : `${index - 1}` }));
    const step = ({ places }: ReturnType<typeof layOut>) => places[1]!.left - places[0]!.left;
    expect(step(layOut(chain(3), PHONE, VISUALS))).toBe(tree.indent);
    const ten = layOut(chain(11), PHONE, VISUALS);
    expect(step(ten)).toBeLessThan(tree.indent);
    expect(ten.width).toBe(PHONE);
    const forty = layOut(chain(41), PHONE, VISUALS);
    expect(step(forty)).toBe(tree.indentLeast);
    expect(forty.width).toBeGreaterThan(PHONE);
    expect(forty.places.at(-1)!.width).toBeGreaterThanOrEqual(tree.nameRoom);
  });

  it("draws each line from the middle of a dot to the middle of the one that grew out of it", () => {
    const { links } = layOut([topic("locks"), topic("keys", { from: "locks" })], PHONE, VISUALS);
    const left = dot.most;
    expect(links).toEqual([{ x: left, y: tree.row / 2, toX: left + tree.indent, toY: tree.row * 1.5 }]);
  });
});
