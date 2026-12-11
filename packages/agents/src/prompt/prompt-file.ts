// Reading the author's prompt template (prompts/mando.md).
//
// The file has two parts, split by a "<!-- CHANGING PART ... -->" comment:
// - above it, the stable part: sent unchanged every time as the system
//   message, so providers can cache it;
// - below it, the changing part: its {{placeholders}} are filled in by code
//   each turn and it's sent as the user message.
// HTML comments are notes for the author and are never sent to the model.

/** Every placeholder the code knows how to fill. */
export const PLACEHOLDERS = [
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

export type Placeholder = (typeof PLACEHOLDERS)[number];
export type PromptValues = Readonly<Partial<Record<Placeholder, string>>>;

export interface PromptFile {
  readonly system: string;
  readonly userTemplate: string;
}

const MARKER = "<!-- CHANGING PART";
const COMMENT = /<!--[\s\S]*?-->/g;
const PLACEHOLDER = /\{\{(\w+)\}\}/g;

const isKnown = (name: string): name is Placeholder => (PLACEHOLDERS as readonly string[]).includes(name);
const placeholdersIn = (text: string) => [...text.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "");

/** Splits the file and checks its placeholders, with errors that say how to fix the file. */
export function parsePromptFile(text: string): PromptFile {
  const at = text.indexOf(MARKER);
  if (at === -1) {
    throw new Error(
      'The prompt file needs a "<!-- CHANGING PART -->" line: everything above it is sent unchanged, everything below is filled in each turn.',
    );
  }
  const system = text.slice(0, at).replace(COMMENT, "").trim();
  const userTemplate = text.slice(at).replace(COMMENT, "").trim();

  const unknown = [...new Set(placeholdersIn(text).filter((name) => !isKnown(name)))];
  if (unknown.length > 0) {
    throw new Error(
      `Unknown placeholders in the prompt file: ${unknown.map((n) => `{{${n}}}`).join(", ")}. ` +
        `Known ones: ${PLACEHOLDERS.map((n) => `{{${n}}}`).join(", ")}.`,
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
    const value = isKnown(name) ? values[name] : undefined;
    if (value === undefined) throw new Error(`No value for ${whole}`);
    return value;
  });
}
