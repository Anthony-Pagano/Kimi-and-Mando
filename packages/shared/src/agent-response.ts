// What an AI agent must send back, as Zod schemas. Every AI reply is checked
// against these before it touches the world (docs/design/tech-stack.md).
// A Zod schema is a description of a shape that can check real data at runtime:
// TypeScript types vanish when the code runs, so they can't check AI output.

import { z } from "zod";
import { KIMI_MOODS, MANDO_MOODS } from "./moods";
import { KIMI_ACTIONS, MANDO_ACTIONS } from "./world";

/**
 * An optional mood. The prompts don't ask for one yet (see docs/prompt-suggestions.md),
 * so a missing or unknown mood is simply no mood: it never makes a reply invalid.
 */
const optionalMood = <T extends readonly [string, ...string[]]>(moods: T) => z.enum(moods).optional().catch(undefined);

/** A number that may be left out. Models write null and 0 for "not applicable", so both count as not given. */
const optionalCount = z.preprocess((count) => (count === null || count === 0 ? undefined : count), z.number().int().positive().optional());

/**
 * Mando's reply, in the shape prompts/mando.md asks for: a private thought,
 * what he says out loud ("" for nothing), one action he can do, for actions
 * whose length he chooses, how many minutes, and, for posting and editing, which of his
 * videos (counting from 1).
 */
export const mandoResponseSchema = z.object({
  thought: z.string().min(1),
  speech: z.string(),
  action: z.enum(MANDO_ACTIONS),
  minutes: optionalCount,
  video: optionalCount,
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
