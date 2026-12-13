// Writing a file whole or not at all: it's written beside the old one first
// and then renamed over it. A rename is all-or-nothing, so a crash halfway
// leaves the last good file.

import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** Replaces the file at `path` with `text`, making its folder if needed. `mode`: who may read it (default: what's usual on this computer). */
export function writeWhole(path: string, text: string, mode?: number): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, text, { mode });
  renameSync(temporary, path);
}
