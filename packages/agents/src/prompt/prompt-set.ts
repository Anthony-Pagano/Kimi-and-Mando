// All four prompt files a run needs, read from prompts/ and checked. Throws with
// a message that says what to fix in the file.

import { loadPrompt } from "./load-prompt";
import { KIMI_PLACEHOLDERS, MANDO_PLACEHOLDERS, parsePromptFile, REFLECTION_PLACEHOLDERS, type PromptFile } from "./prompt-file";

export interface PromptSet {
  readonly mandoPrompt: PromptFile;
  readonly kimiPrompt: PromptFile;
  readonly mandoReflectionPrompt: PromptFile;
  readonly kimiReflectionPrompt: PromptFile;
}

export function loadPromptSet(): PromptSet {
  return {
    mandoPrompt: parsePromptFile(loadPrompt("mando"), MANDO_PLACEHOLDERS),
    kimiPrompt: parsePromptFile(loadPrompt("kimi"), KIMI_PLACEHOLDERS),
    mandoReflectionPrompt: parsePromptFile(loadPrompt("reflection-mando"), REFLECTION_PLACEHOLDERS),
    kimiReflectionPrompt: parsePromptFile(loadPrompt("reflection-kimi"), REFLECTION_PLACEHOLDERS),
  };
}
