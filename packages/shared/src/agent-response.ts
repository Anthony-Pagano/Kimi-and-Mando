// What an AI agent must send back, as Zod schemas. Every AI reply is checked
// against these before it touches the world (docs/design/tech-stack.md).
// A Zod schema is a description of a shape that can check real data at runtime:
// TypeScript types vanish when the code runs, so they can't check AI output.

import { z } from "zod";
import { MANDO_ACTIONS } from "./world";

/**
 * Mando's reply, in the shape prompts/mando.md asks for: a private thought,
 * what he says out loud ("" for nothing), one action he can do, and, for
 * actions whose length he chooses, how many minutes. `minutes: null` counts
 * as not given (models often write null for "not applicable").
 */
export const mandoResponseSchema = z.object({
  thought: z.string().min(1),
  speech: z.string(),
  action: z.enum(MANDO_ACTIONS),
  minutes: z
    .number()
    .int()
    .positive()
    .nullable()
    .optional()
    .transform((minutes) => minutes ?? undefined),
});

export type MandoResponse = z.infer<typeof mandoResponseSchema>;
