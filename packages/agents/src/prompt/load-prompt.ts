// Reading the author's prompt files from prompts/. Code never writes there.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The repo's prompts/ folder (this file is packages/agents/src/prompt/load-prompt.ts). */
export const PROMPTS_DIR = fileURLToPath(new URL("../../../../prompts", import.meta.url));

export function loadPrompt(name: "mando" | "kimi" | "reflection-mando" | "reflection-kimi" | "video-idea" | "video-script" | "video-edit" | "video-note" | "video-check" | "interest-rate" | "interest-want" | "interest-kimi" | "interest-decide" | "read-pages" | "read-news" | "mood-kimi" | "mood-questions", promptsDir: string = PROMPTS_DIR): string {
  const path = join(promptsDir, `${name}.md`);
  if (!existsSync(path)) {
    throw new Error(`Write prompts/${name}.md first: it's ${name}'s prompt template, read from ${path}`);
  }
  return readFileSync(path, "utf8");
}
