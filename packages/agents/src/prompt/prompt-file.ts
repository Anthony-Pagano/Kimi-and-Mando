// Reading the author's prompt templates (prompts/mando.md, prompts/kimi.md).
//
// The file has two parts, split by a "<!-- CHANGING PART ... -->" comment:
// - above it, the stable part: sent unchanged every time as the system
//   message, so providers can cache it;
// - below it, the changing part: its {{placeholders}} are filled in by code
//   each turn and it's sent as the user message.
// HTML comments are notes for the author and are never sent to the model.

/** Every placeholder the code fills in Mando's prompt. */
export const MANDO_PLACEHOLDERS = [
  "day",
  "time",
  "rent",
  "time_until_rent",
  "money",
  "needs_as_feelings",
  "location",
  "current_activity",
  "perception",
  "recent_memories",
  "long_term_memories",
  "available_actions",
] as const;

/** Every placeholder the code fills in Kimi's prompt. */
export const KIMI_PLACEHOLDERS = [
  "day",
  "time",
  "rent",
  "time_until_rent",
  "mando_money",
  "follower_count",
  "points_left",
  "mando_location",
  "mando_activity",
  "perception",
  "apartment_state",
  "recent_memories",
  "long_term_memories",
  "available_actions_with_costs",
] as const;

/** The placeholders in prompts/reflection-mando.md and prompts/reflection-kimi.md. */
export const REFLECTION_PLACEHOLDERS = ["week", "how_it_ended", "recent_memories", "long_term_memories"] as const;

/** The placeholders in prompts/video-idea.md, video-script.md, video-edit.md, video-note.md and video-check.md. */
export const VIDEO_IDEA_PLACEHOLDERS = ["recent_memories", "long_term_memories", "past_videos", "interests", "kimis_idea", "too_alike", "most_lessons", "lessons", "problem"] as const;
export const VIDEO_SCRIPT_PLACEHOLDERS = ["idea", "recent_memories", "long_term_memories", "past_videos", "lessons", "problem"] as const;
export const VIDEO_EDIT_PLACEHOLDERS = ["video", "refused", "too_alike", "recent_memories", "long_term_memories", "past_videos", "problem"] as const;
export const VIDEO_NOTE_PLACEHOLDERS = ["video", "how_it_did", "recent_memories", "long_term_memories", "past_videos", "problem"] as const;
export const VIDEO_CHECK_PLACEHOLDERS = ["video", "problem"] as const;

/** The placeholders in prompts/interest-rate.md, interest-want.md, interest-kimi.md and interest-decide.md. */
export const INTEREST_RATE_PLACEHOLDERS = ["topic", "findings", "earlier", "interests", "recent_memories", "long_term_memories", "problem"] as const;
export const INTEREST_WANT_PLACEHOLDERS = ["topic", "findings", "score", "reason", "interests", "room", "recent_memories", "long_term_memories", "problem"] as const;
export const INTEREST_KIMI_PLACEHOLDERS = ["day", "time", "rent", "time_until_rent", "money", "topic", "interests", "words", "recent_memories", "long_term_memories", "problem"] as const;
export const INTEREST_DECIDE_PLACEHOLDERS = ["topic", "score", "reason", "room", "words", "kimi", "interests", "recent_memories", "long_term_memories", "problem"] as const;

/** The placeholders in prompts/mood-kimi.md. */
export const MOOD_PLACEHOLDERS = ["recent_memories", "long_term_memories", "questions", "problem"] as const;

export type MandoPlaceholder = (typeof MANDO_PLACEHOLDERS)[number];
export type KimiPlaceholder = (typeof KIMI_PLACEHOLDERS)[number];
export type PromptValues = Readonly<Record<string, string>>;

export interface PromptFile {
  readonly system: string;
  readonly userTemplate: string;
}

const MARKER = "<!-- CHANGING PART";
const COMMENT = /<!--[\s\S]*?-->/g;
const PLACEHOLDER = /\{\{(\w+)\}\}/g;

const placeholdersIn = (text: string) => [...text.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "");

/**
 * Splits the file and checks its placeholders against the ones the code fills
 * for this agent, with errors that say how to fix the file.
 */
export function parsePromptFile(text: string, known: readonly string[] = MANDO_PLACEHOLDERS): PromptFile {
  const at = text.indexOf(MARKER);
  if (at === -1) {
    throw new Error(
      'The prompt file needs a "<!-- CHANGING PART -->" line: everything above it is sent unchanged, everything below is filled in each turn.',
    );
  }
  const system = text.slice(0, at).replace(COMMENT, "").trim();
  const userTemplate = text.slice(at).replace(COMMENT, "").trim();

  const unknown = [...new Set(placeholdersIn(text).filter((name) => !known.includes(name)))];
  if (unknown.length > 0) {
    throw new Error(
      `Unknown placeholders in the prompt file: ${unknown.map((n) => `{{${n}}}`).join(", ")}. ` +
        `Known ones: ${known.map((n) => `{{${n}}}`).join(", ")}.`,
    );
  }
  if (placeholdersIn(system).length > 0) {
    throw new Error("Placeholders only work below the CHANGING PART line; the part above is sent as written.");
  }
  return { system, userTemplate };
}

/** Replaces each {{placeholder}} with its value. */
export function fillTemplate(template: string, values: PromptValues): string {
  return template.replace(PLACEHOLDER, (whole, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`No value for ${whole}`);
    return value;
  });
}
