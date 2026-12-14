// Putting a prompt together from the author's template. The stable part is the
// system message (cached by providers); the filled-in changing part is the user
// message (brain-loop.md, "Prompt order").

import { fillTemplate, type PromptFile, type PromptValues } from "./prompt-file";

export interface Prompt {
  readonly system: string;
  readonly user: string;
  /** Set for a reply that's plain text and not JSON, like a script, written without thinking first: the longest it may be. A token is about 4 characters. */
  readonly plainText?: { readonly maxTokens: number };
}

/** Builds either agent's prompt from their template and this turn's values. */
export function buildPrompt(file: PromptFile, values: PromptValues): Prompt {
  return { system: file.system, user: fillTemplate(file.userTemplate, values) };
}

/** The same as buildPrompt; kept for Mando's existing callers. */
export const buildMandoPrompt = buildPrompt;
