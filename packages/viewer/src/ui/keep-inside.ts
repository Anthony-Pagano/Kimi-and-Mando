// Keeps a character's bubbles inside the window. Their stack sits above the
// head; when the head is near the top, the stack would be cut off there, so
// it slides down, and sideways past the head so it doesn't cover the face.
// Pure sums on pixels: no page and no 3D, so it can be tested anywhere.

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

/** How far to move a stack, right and down, to keep it `margin` pixels inside the window. */
export function keepInside(
  { point, grows, size, headHalf }: Stack,
  window: { readonly width: number; readonly height: number },
  margin: number,
): { readonly x: number; readonly y: number } {
  // A head that's out of sight (someone dragged the camera away) keeps its bubbles with it.
  if (point.x < 0 || point.x > window.width || point.y < 0 || point.y > window.height) return { x: 0, y: 0 };
  const down = Math.max(0, margin - (point.y - size.height));
  // As far sideways as down, until it's past the head: so it slides smoothly as he walks, and never jumps.
  const aside = Math.min(down, headHalf) * (grows === "left" ? -1 : 1);
  const before = grows === "left" ? point.x - size.width : point.x;
  const left = Math.max(margin, Math.min(window.width - margin - size.width, before + aside));
  return { x: left - before, y: down };
}
