// Everything that looking things up needs: the search, the AI that reads and
// rates, and their prompts. Without it he's simply never offered it.

import type { ChatClient } from "../ai/client";
import { loadPrompt } from "../prompt/load-prompt";
import { INTEREST_DECIDE_PLACEHOLDERS, INTEREST_KIMI_PLACEHOLDERS, INTEREST_RATE_PLACEHOLDERS, INTEREST_WANT_PLACEHOLDERS, parsePromptFile, type PromptFile } from "../prompt/prompt-file";
import type { EpochMs } from "@kimi-mando/shared";
import type { FoundPage, WebSearch } from "../web/search";
import { loadWebPrompts, type WebPrompts } from "../web/web-prompts";

export interface InterestPrompts {
  /** How much he liked it. */
  readonly rate: PromptFile;
  /** Whether he wants it on his list, and what he tells Kimi. */
  readonly want: PromptFile;
  /** What she says to that. */
  readonly kimi: PromptFile;
  /** What he does, having heard her. */
  readonly decide: PromptFile;
}

/** The pages of his last search, and when he began it (null before the first). They're kept until they've been read, as every search counts. Only here and not in the save: after a restart it's searched once more. */
export interface LastSearch {
  startedAt: EpochMs | null;
  pages: readonly FoundPage[];
}

export interface InterestTools {
  readonly client: ChatClient;
  readonly search: WebSearch;
  /** For the calls that read what strangers wrote. They never see anything about him. */
  readonly web: WebPrompts;
  readonly prompts: InterestPrompts;
  readonly lastSearch: LastSearch;
}

export const loadInterestPrompts = (): InterestPrompts => ({
  rate: parsePromptFile(loadPrompt("interest-rate"), INTEREST_RATE_PLACEHOLDERS),
  want: parsePromptFile(loadPrompt("interest-want"), INTEREST_WANT_PLACEHOLDERS),
  kimi: parsePromptFile(loadPrompt("interest-kimi"), INTEREST_KIMI_PLACEHOLDERS),
  decide: parsePromptFile(loadPrompt("interest-decide"), INTEREST_DECIDE_PLACEHOLDERS),
});

export const loadInterestTools = (client: ChatClient, search: WebSearch): InterestTools => ({ client, search, web: loadWebPrompts(), prompts: loadInterestPrompts(), lastSearch: { startedAt: null, pages: [] } });
