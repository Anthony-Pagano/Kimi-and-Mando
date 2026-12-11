import { describe, expect, it } from "vitest";
import { keepInside, type Stack } from "./keep-inside";

const WINDOW = { width: 1000, height: 600 };
/** A stack 200 wide and 170 tall, its corner at `point`, over a head reaching 30 to each side. */
const stack = (grows: "left" | "right", x: number, y: number, size = { width: 200, height: 170 }): Stack => ({
  point: { x, y },
  grows,
  size,
  headHalf: 30,
});
const moved = (each: Stack) => keepInside(each, WINDOW, 8);
/** Where its edges end up. */
function edges(each: Stack) {
  const { x, y } = moved(each);
  const left = (each.grows === "left" ? each.point.x - each.size.width : each.point.x) + x;
  const bottom = each.point.y + y;
  return { left, right: left + each.size.width, top: bottom - each.size.height, bottom };
}

describe("keeping bubbles in the window", () => {
  it("leaves a stack that fits where it is", () => {
    expect(moved(stack("left", 500, 300))).toEqual({ x: 0, y: 0 });
    expect(moved(stack("right", 500, 300))).toEqual({ x: 0, y: 0 });
  });

  it("slides one that would leave the top down, and off to its own side of the head", () => {
    const his = edges(stack("left", 500, 100));
    expect(his.top).toBe(8);
    expect(his.right).toBe(470); // clear of a head reaching from 470 to 530
    const hers = edges(stack("right", 500, 100));
    expect(hers.top).toBe(8);
    expect(hers.left).toBe(530);
  });

  it("moves smoothly: a stack just over the top only moves a little", () => {
    expect(moved(stack("left", 500, 177))).toEqual({ x: -1, y: 1 });
  });

  it("keeps a stack off the left and right edges", () => {
    expect(edges(stack("left", 120, 300)).left).toBe(8);
    expect(edges(stack("right", 950, 300)).right).toBe(992);
  });

  it("keeps the top in sight when a stack is too tall for the window", () => {
    expect(edges(stack("left", 500, 300, { width: 200, height: 900 })).top).toBe(8);
  });

  it("leaves the bubbles of a head that's out of the window alone", () => {
    expect(moved(stack("left", 500, -40))).toEqual({ x: 0, y: 0 });
    expect(moved(stack("right", 1100, 300))).toEqual({ x: 0, y: 0 });
  });
});
