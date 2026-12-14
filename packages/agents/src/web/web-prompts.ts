// The prompts of the AI that reads the web for Mando (prompts/read-pages.md and
// prompts/read-news.md). It isn't him: it has no memories, and all it can do is
// fill in a form.

import { loadPrompt } from "../prompt/load-prompt";
import { parsePromptFile, type PromptFile } from "../prompt/prompt-file";

export interface WebPrompts {
  /** Reading what he looked up (read-pages.ts). */
  readonly pages: PromptFile;
  /** Picking the day's headlines (read-news.ts). */
  readonly news: PromptFile;
}

export function loadWebPrompts(): WebPrompts {
  return {
    pages: parsePromptFile(loadPrompt("read-pages"), ["topic", "about", "pages", "problem"]),
    news: parsePromptFile(loadPrompt("read-news"), ["pages", "problem"]),
  };
}
