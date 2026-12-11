// Turning the AI's reply text into a checked response, or a reason it isn't one.
// Invalid replies are rejected, never patched up (packages/agents/CLAUDE.md).

import { mandoResponseSchema, type MandoResponse } from "@kimi-mando/shared";
import { z } from "zod";

export type ParseResult =
  | { readonly ok: true; readonly response: MandoResponse }
  | { readonly ok: false; readonly reason: string };

/** A reply wrapped in a ```json ... ``` code fence, which models sometimes add. */
const CODE_FENCE = /^```(?:json)?\s*([\s\S]*?)\s*```$/;

export function parseMandoResponse(text: string): ParseResult {
  const trimmed = text.trim();
  const unfenced = CODE_FENCE.exec(trimmed)?.[1] ?? trimmed;

  let data: unknown;
  try {
    data = JSON.parse(unfenced);
  } catch {
    return { ok: false, reason: "Your reply wasn't a JSON object." };
  }

  const result = mandoResponseSchema.safeParse(data);
  if (!result.success) return { ok: false, reason: `Your reply didn't match the format: ${z.prettifyError(result.error)}` };
  return { ok: true, response: result.data };
}
