// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { drawScores } from "./score-chart";
import { DAY, NOW, topic } from "./test-interests";

const { chart } = VISUALS.map;
const at = (days: number) => NOW - days * DAY;
const rated = (days: number, score: number) => ({ at: at(days), score, reason: "" });
const draw = (more: Parameters<typeof topic>[1], width = 340) => drawScores(topic("stars", more), NOW, width, VISUALS);
const numbers = (svg: SVGSVGElement, selector: string, name: string) => [...svg.querySelectorAll(selector)].map((part) => Number(part.getAttribute(name)));

describe("the chart of his scores", () => {
  it("has a dot for each time he looked it up, left to right, the higher the better he liked it", () => {
    const svg = draw({ ratings: [rated(10, 5), rated(5, 10), rated(1, 0)], score: 0 });
    const x = numbers(svg, ".score", "cx");
    const y = numbers(svg, ".score", "cy");
    expect(x[0]).toBe(chart.left);
    expect(x[1]!).toBeCloseTo((chart.left + 340 - chart.right) / 2, 0);
    expect(x[2]!).toBeLessThan(340 - chart.right);
    expect(y[1]!).toBeLessThan(y[0]!);
    expect(y[0]!).toBeLessThan(y[2]!);
  });

  it("goes on to what he gives it by now, or to when it left his list", () => {
    const end = (svg: SVGSVGElement) => numbers(svg, ".since", "x2")[0];
    expect(end(draw({ ratings: [rated(10, 8)], score: 6.5, status: "interest" }))).toBe(340 - chart.right);
    const faded = draw({ ratings: [rated(10, 8)], score: 4.5, status: "faded", milestones: [{ at: at(5), type: "faded" }] });
    expect(end(faded)!).toBeCloseTo((chart.left + 340 - chart.right) / 2, 0);
  });

  it("keeps everything inside, also when he looked it up only once, just now", () => {
    const svg = draw({ ratings: [rated(0, 8)], score: 8 });
    for (const x of numbers(svg, "circle", "cx")) {
      expect(x).toBeGreaterThanOrEqual(chart.left);
      expect(x).toBeLessThanOrEqual(340 - chart.right);
    }
  });

  it("marks what happened on its day, those close together over one another", () => {
    const svg = draw({
      ratings: [rated(10, 8)],
      milestones: [{ at: at(10), type: "kept" }, { at: at(9.9), type: "hobby" }, { at: at(2), type: "levelUp", level: 2 }],
    });
    expect([...svg.querySelectorAll(".mark text")].map((sign) => sign.textContent)).toEqual(["+", "★", "↑"]);
    const y = numbers(svg, ".mark .sign", "cy");
    expect(y[1]!).toBeLessThan(y[0]!);
    expect(y[2]).toBe(y[0]);
    expect(svg.querySelectorAll(".mark title")[2]!.textContent).toBe("7 Dec: Up to level 2");
  });

  it("never needs more than its few rows of marks", () => {
    const milestones = Array.from({ length: 30 }, (_, index) => ({ at: at(1) + index, type: "levelUp" as const, level: 2 }));
    const svg = draw({ ratings: [rated(10, 8)], milestones });
    expect(new Set(numbers(svg, ".mark .sign", "cy")).size).toBe(chart.mark.rows);
    expect(Math.min(...numbers(svg, ".mark .sign", "cy"))).toBeGreaterThanOrEqual(chart.mark.radius);
  });

  it("says in words what it shows", () => {
    expect(draw({ ratings: [rated(10, 5), rated(1, 8)], score: 7.75 }).getAttribute("aria-label")).toBe("His scores for stars out of 10: 5, 8, and 7.8 by now");
    expect(draw({ ratings: [rated(10, 5)], score: 4, status: "dropped" }).getAttribute("aria-label")).toBe("His scores for stars out of 10: 5, and 4 in the end");
  });
});
