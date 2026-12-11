// What an AI agent must send back, as Zod schemas. Every AI reply is checked
// against these before it touches the world (docs/design/tech-stack.md).
// A Zod schema is a description of a shape that can check real data at runtime:
// TypeScript types vanish when the code runs, so they can't check AI output.

import { z } from "zod";
import { MANDO_ACTIONS } from "./world";

/** `{ action, minutes? }`: an action Mando knows, and a positive whole number of minutes if given. */
export const actionRequestSchema = z.object({
  action: z.enum(MANDO_ACTIONS),
  minutes: z.number().int().positive().optional(),
});

/** Mando's reply: a private thought, what he says out loud ("" for nothing), and an action or null. */
export const mandoResponseSchema = z.object({
  thought: z.string().min(1),
  speech: z.string(),
  action: actionRequestSchema.nullable(),
});

export type MandoResponse = z.infer<typeof mandoResponseSchema>;
