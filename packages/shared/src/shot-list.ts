// A shot list: the whole of one of Mando's videos, written down
// (docs/design/instagram.md, "The shot list"). Code turns it into the film.
// Every choice but the words comes from a menu below, so a list that passes
// these schemas can always be filmed. How long things may be is a dial, so
// the simulation checks that (checkShotList).

import { z } from "zod";
import { MANDO_MOODS } from "./moods";

/** Where he is and what he's doing: movements he already has in the apartment. */
export const SHOT_POSES = ["deskTalk", "vlog", "bedLie", "couchLie", "couchTalk", "gaming", "cooking", "scrolling", "cheer", "slump"] as const;
/** Where the camera stands. */
export const SHOT_ANGLES = ["closeUp", "medium", "wide", "low", "high"] as const;
/** What the camera does during the shot. */
export const SHOT_MOVES = ["still", "slowZoom", "pullBack", "punchIn", "shake"] as const;
export const SHOT_SOUNDS = ["none", "pop", "ding", "whoosh", "recordScratch", "drumHit", "sadTrombone"] as const;
/** How fast he talks and moves. */
export const SHOT_SPEEDS = ["slow", "normal", "fast"] as const;

export type ShotPose = (typeof SHOT_POSES)[number];
export type ShotAngle = (typeof SHOT_ANGLES)[number];
export type ShotMove = (typeof SHOT_MOVES)[number];
export type ShotSound = (typeof SHOT_SOUNDS)[number];
export type ShotSpeed = (typeof SHOT_SPEEDS)[number];

export const shotSchema = z.object({
  pose: z.enum(SHOT_POSES),
  angle: z.enum(SHOT_ANGLES),
  /** His face, from the same moods he has in the apartment. */
  face: z.enum(MANDO_MOODS).default("bored"),
  /** What he says; "" for a shot where he says nothing. */
  line: z.string().trim(),
  /** Words on screen, besides the captions. */
  onScreen: z.string().trim().default(""),
  move: z.enum(SHOT_MOVES).default("still"),
  sound: z.enum(SHOT_SOUNDS).default("none"),
  speed: z.enum(SHOT_SPEEDS).default("normal"),
});

export const shotListSchema = z.object({
  title: z.string().trim().min(1, "the title is empty"),
  shots: z.array(shotSchema),
  /** What goes under the video on Instagram, hashtags included. */
  caption: z.string().trim(),
});

/** What he decides before writing one: the idea, and the lessons he wants to read (prompts/content/). */
export const videoIdeaSchema = z.object({
  idea: z.string().trim().min(1, "the idea is empty"),
  lessons: z.array(z.string().trim()).default([]),
  /** The interest of his it's about, and the number of the fact it uses. Only to keep track, so anything odd here counts as none. */
  interest: z.string().nullish().catch(null),
  fact: z.number().nullish().catch(null),
});

/** What he does with a draft he has reopened (prompts/video-edit.md). With "change" comes a whole new shot list, and what it's about now. */
export const videoDecisionSchema = z.object({
  decision: z.enum(["change", "keep", "bin"]),
  idea: z.string().trim().nullish(),
});

/** What he writes down about how a video did (prompts/video-note.md). It can be empty. */
export const videoNoteSchema = z.object({ note: z.string() });

/** The checker's answer about a video that's about to be posted (prompts/video-check.md). */
export const videoCheckSchema = z.object({
  ok: z.boolean(),
  reason: z.string().trim().default(""),
});

export type Shot = z.infer<typeof shotSchema>;
export type ShotList = z.infer<typeof shotListSchema>;
/** What came of editing a draft. Without `idea`, it's still about the same thing. */
export type VideoEdit = { readonly decision: "change"; readonly list: ShotList; readonly idea?: string } | { readonly decision: "keep" | "bin" };
export type VideoIdea = z.infer<typeof videoIdeaSchema>;
