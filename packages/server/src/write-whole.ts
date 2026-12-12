// Writing a file whole or not at all: it's written beside the old one first
// and then renamed over it. A rename is all-or-nothing, so a crash halfway
// leaves the last good file.

import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** Replaces the file at `path` with `text`, making its folder if needed. */
export function writeWhole(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, text);
  renameSync(temporary, path);
}
