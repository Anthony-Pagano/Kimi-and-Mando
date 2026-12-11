// Putting a prompt together from the author's template. The stable part is the
// system message (cached by providers); the filled-in changing part is the user
// message (brain-loop.md, "Prompt order").

import { fillTemplate, type PromptFile, type PromptValues } from "./prompt-file";

export interface Prompt {
  readonly system: string;
  readonly user: string;
}

export function buildMandoPrompt(file: PromptFile, values: PromptValues): Prompt {
  return { system: file.system, user: fillTemplate(file.userTemplate, values) };
}
