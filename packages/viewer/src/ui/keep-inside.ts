// Keeps a character's bubbles inside the window, and off what's written in its
// top corners: his needs, and his coins and rent. Their stack sits above the
// head; when the head is near the top, the stack would be cut off there or
// cover a corner, so it slides down, and sideways past the head so it doesn't
// cover the face. Pure sums on pixels: no page and no 3D, so it can be tested
// anywhere.

/** A stack of bubbles, in pixels from the window's top left corner. */
export interface Stack {
  /** The point above the head that the stack's bottom corner sits on. */
  readonly point: { readonly x: number; readonly y: number };
  /** Which way it grows from there (Mando's to the left, Kimi's to the right). */
  readonly grows: "left" | "right";
  readonly size: { readonly width: number; readonly height: number };
  /** How far the head reaches to each side of the point. */
  readonly headHalf: number;
}

/** A corner with something to read in it, from the window's top down to its foot. */
export interface Corner {
  readonly left: number;
  readonly right: number;
  readonly foot: number;
}

/** The space to leave, in pixels. */
export interface Space {
  /** Between the stack and the window's edges. */
  readonly margin: number;
  /** Between the stack and a corner. */
  readonly gap: number;
  /** As far as it may move sideways over the head, to get past a corner. */
  readonly aside: number;
}

/** How far to move a stack, right and down, to keep it inside the window and off the corners, and whether it covers one all the same. */
export function keepInside(
  { point, grows, size, headHalf }: Stack,
  window: { readonly width: number; readonly height: number },
  { margin, gap, aside }: Space,
  corners: readonly Corner[] = [],
): { readonly x: number; readonly y: number; readonly covers: boolean } {
  const before = grows === "left" ? point.x - size.width : point.x;
  const top = point.y - size.height;
  /** The corners it comes too near to (or covers, with no `space` round it) once it's moved so far. */
  const near = (x: number, y: number, space: number): Corner[] =>
    corners.filter(({ left, right, foot }) => before + x < right + space && before + x + size.width > left - space && top + y < foot + space && top + y + size.height > 0);
  const moved = (x: number, y: number) => ({ x, y, covers: near(x, y, 0).length > 0 });
  // A head that's out of sight (someone dragged the camera away) keeps its bubbles with it.
  if (point.x < 0 || point.x > window.width || point.y < 0 || point.y > window.height) return moved(0, 0);

  /** The nearest to so far sideways that's inside the window. */
  const inside = (x: number): number => Math.max(margin, Math.min(window.width - margin - size.width, before + x)) - before;
  // As far sideways as down, until it's past the head: so it slides smoothly as he walks, and never jumps.
  const lowered = (down: number): number => inside(Math.min(down, headHalf) * (grows === "left" ? -1 : 1));
  const down = Math.max(0, margin - top);
  const plain = lowered(down);
  const blocked = near(plain, down, gap - 1e-6);
  if (blocked.length === 0) return moved(plain, down);

  // Past the corner, if that's only a little way and the stack is still over the head, not beside it.
  const sideways = blocked.map(({ left, right }) => (left <= 0 ? right + gap - before : left - gap - size.width - before));
  if (down === 0) {
    const x = sideways.find((x) => Math.abs(x) <= aside && inside(x) === x && near(x, 0, gap - 1e-6).length === 0);
    if (x !== undefined) return moved(x, 0);
  }
  // Else under it, if there's room.
  const under = Math.max(...corners.filter((corner) => blocked.includes(corner) || near(lowered(headHalf), down, gap).includes(corner)).map(({ foot }) => foot + gap - top));
  if (top + under + size.height <= window.height - margin) return moved(lowered(under), under);
  return moved(plain, down);
}
