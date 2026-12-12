// Asking the AI for something and checking the reply. A reply that can't be
// used is asked for again with the reason, `DIALS.video.retries` times. An AI
// that can't be reached isn't asked again here: whoever called tries later.

import { DIALS } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { buildPrompt } from "../prompt/build-prompt";
import type { PromptFile, PromptValues } from "../prompt/prompt-file";
import type { Parsed } from "../response/parse-response";

export type Answer<T> =
  | { readonly ok: true; readonly response: T }
  /** `unreachable`: there was no reply at all, so it's worth trying again later. */
  | { readonly ok: false; readonly reason: string; readonly unreachable: boolean };

/** Asks until a reply passes `check`. `file` has a {{problem}} placeholder for what was wrong with the last one. Never throws. */
export async function ask<T>(client: ChatClient, file: PromptFile, values: PromptValues, check: (text: string) => Parsed<T>): Promise<Answer<T>> {
  let reason = "";
  for (let tries = 0; tries <= DIALS.video.retries; tries++) {
    const problem = reason === "" ? "" : `Your last try couldn't be used: ${reason}`;
    let text: string;
    try {
      text = await client.complete(buildPrompt(file, { ...values, problem }));
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : String(error), unreachable: true };
    }
    const checked = check(text);
    if (checked.ok) return checked;
    reason = checked.reason;
  }
  return { ok: false, reason, unreachable: false };
}
