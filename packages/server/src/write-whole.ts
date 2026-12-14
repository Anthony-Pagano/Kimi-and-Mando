// Writing a file whole or not at all: it's written beside the old one first
// and then renamed over it. A rename is all-or-nothing, so a crash halfway
// leaves the last good file.

import { closeSync, fsyncSync, mkdirSync, openSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface WriteOptions {
  /** Who may read it (default: what's usual on this computer). */
  readonly mode?: number;
  /** Wait until it's really on the disk, so that even a power cut leaves the old file or this one. Too slow for something written at every step. */
  readonly sure?: boolean;
}

/** Replaces the file at `path` with `content`, making its folder if needed. */
export function writeWhole(path: string, content: string | Uint8Array, { mode, sure = false }: WriteOptions = {}): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  const file = openSync(temporary, "w", mode);
  try {
    writeFileSync(file, content);
    if (sure) fsyncSync(file);
  } finally {
    closeSync(file);
  }
  renameSync(temporary, path);
}
