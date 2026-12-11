// What an AI agent must send back, as Zod schemas. Every AI reply is checked
// against these before it touches the world (docs/design/tech-stack.md).
// A Zod schema is a description of a shape that can check real data at runtime:
// TypeScript types vanish when the code runs, so they can't check AI output.

import { z } from "zod";
import { KIMI_ACTIONS, MANDO_ACTIONS } from "./world";

/** How each of them comes across right now, for the viewer's art (docs/design/art-style.md). */
export const MANDO_MOODS = ["bored", "smug", "guilty", "excited"] as const;
export const KIMI_MOODS = ["calm", "frustrated", "fed up"] as const;
export type MandoMood = (typeof MANDO_MOODS)[number];
export type KimiMood = (typeof KIMI_MOODS)[number];

/**
 * An optional mood. The prompts don't ask for one yet (see docs/prompt-suggestions.md),
 * so a missing or unknown mood is simply no mood: it never makes a reply invalid.
 */
const optionalMood = <T extends readonly [string, ...string[]]>(moods: T) => z.enum(moods).optional().catch(undefined);

/**
 * Mando's reply, in the shape prompts/mando.md asks for: a private thought,
 * what he says out loud ("" for nothing), one action he can do, and, for
 * actions whose length he chooses, how many minutes. `minutes: null` and
 * `minutes: 0` count as not given: models write both for "not applicable",
 * and no action can last 0 minutes, so nothing is being guessed.
 */
export const mandoResponseSchema = z.object({
  thought: z.string().min(1),
  speech: z.string(),
  action: z.enum(MANDO_ACTIONS),
  minutes: z.preprocess(
    (minutes) => (minutes === null || minutes === 0 ? undefined : minutes),
    z.number().int().positive().optional(),
  ),
  mood: optionalMood(MANDO_MOODS),
});

export type MandoResponse = z.infer<typeof mandoResponseSchema>;

/** Kimi's reply, in the shape prompts/kimi.md asks for. Her actions all have a fixed length. */
export const kimiResponseSchema = z.object({
  thought: z.string().min(1),
  speech: z.string(),
  action: z.enum(KIMI_ACTIONS),
  mood: optionalMood(KIMI_MOODS),
});

export type KimiResponse = z.infer<typeof kimiResponseSchema>;

/**
 * A weekly reflection: 2 to 3 sentences looking back on the week, in the
 * agent's own words (docs/design/memory.md). The length limit is a dial, so the
 * agents package checks it.
 */
export const reflectionSchema = z.object({
  reflection: z.string().trim().min(1, "the reflection is empty"),
});
export type ReflectionResponse = z.infer<typeof reflectionSchema>;
