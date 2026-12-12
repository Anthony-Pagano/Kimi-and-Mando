// A short code for the shape of some plain data, for tests that must fail when
// what's written to a file changes shape.

import { createHash } from "node:crypto";

/** Every path through a save's objects (array items merged), so a change of shape shows up. */
function shapeOf(value: unknown, path = "", into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value) shapeOf(item, `${path}[]`, into);
  else if (typeof value === "object" && value !== null) {
    for (const [key, inner] of Object.entries(value)) shapeOf(inner, `${path}.${key}`, into);
  } else into.add(path);
  return into;
}

/** Changes when the data's shape does, never when only its values do. */
export function fingerprint(value: unknown): string {
  return createHash("sha256").update([...shapeOf(value)].sort().join("\n")).digest("hex").slice(0, 16);
}
