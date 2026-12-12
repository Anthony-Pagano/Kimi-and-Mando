import { describe, expect, it } from "vitest";
import { keepInside, type Corner, type Stack } from "./keep-inside";

const WINDOW = { width: 1000, height: 600 };
const SPACE = { margin: 8, gap: 6, aside: 70 };
/** A stack 200 wide and 170 tall, its corner at `point`, over a head reaching 30 to each side. */
const stack = (grows: "left" | "right", x: number, y: number, size = { width: 200, height: 170 }): Stack => ({
  point: { x, y },
  grows,
  size,
  headHalf: 30,
});
const moved = (each: Stack) => {
  const { x, y } = keepInside(each, WINDOW, SPACE);
  return { x, y };
};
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

describe("keeping bubbles off what's in the top corners", () => {
  const CORNERS: readonly Corner[] = [{ left: 0, right: 300, foot: 100 }, { left: 750, right: 1000, foot: 130 }];
  const placed = (each: Stack, window = WINDOW) => {
    const { x, y, covers } = keepInside(each, window, SPACE, CORNERS);
    const left = (each.grows === "left" ? each.point.x - each.size.width : each.point.x) + x;
    return { left, right: left + each.size.width, top: each.point.y + y - each.size.height, y, covers };
  };
  const apart = ({ left, right, top }: ReturnType<typeof placed>): boolean => CORNERS.every((corner) => right <= corner.left || left >= corner.right || top >= corner.foot);

  it("has a stack clear of them, wherever the head is", () => {
    for (const grows of ["left", "right"] as const) {
      for (let x = 0; x <= 1000; x += 5) {
        for (let y = 0; y <= 400; y += 10) {
          const where = placed(stack(grows, x, y));
          expect(apart(where), `${grows} at ${x}, ${y}: ${JSON.stringify(where)}`).toBe(true);
          expect(where.covers).toBe(false);
        }
      }
    }
  });

  it("moves it aside over the head if that's enough, else down past the head, and not at all if it's nowhere near", () => {
    expect(placed(stack("left", 620, 180))).toMatchObject({ left: 420, y: 0 });
    // 30 pixels into the left corner, with room for the gap.
    expect(placed(stack("left", 470, 180))).toMatchObject({ left: 306, y: 0 });
    expect(placed(stack("right", 600, 180))).toMatchObject({ right: 744, y: 0 });
    // Too far in: under it, and clear of the head, which reaches 30 to each side.
    expect(placed(stack("left", 350, 180))).toMatchObject({ right: 320, top: 106 });
    expect(placed(stack("right", 700, 180))).toMatchObject({ left: 730, top: 136 });
  });

  it("says when there's no room for it but over one", () => {
    const low = { width: 1000, height: 260 };
    expect(placed(stack("left", 350, 200), low).covers).toBe(true);
    expect(placed(stack("left", 650, 200), low).covers).toBe(false);
  });
});
