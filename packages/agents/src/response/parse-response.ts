// Turning the AI's reply text into a checked response, or a reason it isn't one.
// Invalid replies are rejected, never patched up (packages/agents/CLAUDE.md).

import { kimiResponseSchema, mandoResponseSchema, type KimiResponse, type MandoResponse } from "@kimi-mando/shared";
import { z } from "zod";

export type Parsed<T> = { readonly ok: true; readonly response: T } | { readonly ok: false; readonly reason: string };
export type ParseResult = Parsed<MandoResponse>;

/** A reply wrapped in a ```json ... ``` code fence, which models sometimes add. */
const CODE_FENCE = /^```(?:json)?\s*([\s\S]*?)\s*```$/;

function parseWith<T>(schema: z.ZodType<T>, text: string): Parsed<T> {
  const trimmed = text.trim();
  const unfenced = CODE_FENCE.exec(trimmed)?.[1] ?? trimmed;

  let data: unknown;
  try {
    data = JSON.parse(unfenced);
  } catch {
    return { ok: false, reason: "Your reply wasn't a JSON object." };
  }

  const result = schema.safeParse(data);
  if (!result.success) return { ok: false, reason: `Your reply didn't match the format: ${z.prettifyError(result.error)}` };
  return { ok: true, response: result.data };
}

export const parseMandoResponse = (text: string): Parsed<MandoResponse> => parseWith(mandoResponseSchema, text);
export const parseKimiResponse = (text: string): Parsed<KimiResponse> => parseWith(kimiResponseSchema, text);
