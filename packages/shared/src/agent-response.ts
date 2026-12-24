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

/** Words that may be left out, null included. */
const optionalWords = z.preprocess((words) => (words === null ? undefined : words), z.string().optional());
/** A name, or null for none. Models also write "" and "null" for that. */
const nameOrNull = z.preprocess((name) => (name === undefined || (typeof name === "string" && ["", "null", "none"].includes(name.trim().toLowerCase())) ? null : name), z.string().nullable());

/**
 * Mando's reply, in the shape prompts/mando.md asks for: a private thought,
 * what he says out loud ("" for nothing), one action he can do, for actions
 * whose length he chooses, how many minutes, and, for posting and editing, which of his
 * videos (counting from 1). For looking something up: the topic, what exactly
 * about it, and whether he wants to do that again.
 */
export const mandoResponseSchema = z.object({
  thought: z.string().min(1),
  speech: z.string(),
  action: z.enum(MANDO_ACTIONS),
  minutes: optionalCount,
  video: optionalCount,
  topic: optionalWords,
  about: optionalWords,
  again: z.boolean().optional().catch(undefined),
  mood: optionalMood(MANDO_MOODS),
});

export type MandoResponse = z.infer<typeof mandoResponseSchema>;

/** Kimi's reply, in the shape prompts/kimi.md asks for. Her actions all have a fixed length. `cheer` is the hobby of his she's cheering him on about, if she is. */
export const kimiResponseSchema = z.object({
  thought: z.string().min(1),
  speech: z.string(),
  action: z.enum(KIMI_ACTIONS),
  cheer: optionalWords.catch(undefined),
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

/** How much he liked something he looked up (docs/design/interests.md, "The rating"). */
export const ratingSchema = z.object({
  score: z.number().int().min(0).max(10),
  reason: z.string().trim().min(1, "the reason is empty"),
  /** The interest that led him to it. */
  from: nameOrNull,
});
export type RatingResponse = z.infer<typeof ratingSchema>;

/** Whether he wants it on his list, what he tells Kimi about it, and what it would replace. */
export const wantSchema = z.object({ want: z.boolean(), words: z.string().trim(), instead: nameOrNull });
export type WantResponse = z.infer<typeof wantSchema>;

/** What Kimi says to that: "" for nothing. */
export const nudgeSchema = z.object({ speech: z.string().trim() });

/** And what he does, having heard her. */
export const keepSchema = z.object({ keep: z.boolean() });

/**
 * What Kimi answers to the questions about her and Mando (docs/design/memory.md,
 * "The experiment"): under each question's letter, the answer she picked and why.
 * Whether it's one of the answers is checked in the agents package.
 */
export const moodReplySchema = z.record(z.string(), z.object({ answer: z.string(), why: z.string() }));
