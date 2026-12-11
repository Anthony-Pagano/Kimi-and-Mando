// Settings for how the agents see the world. Tunable simulation numbers live in
// packages/sim/src/config/dials.ts; these are choices about the prompt.

/**
 * How Mando's needs appear in his prompt. The design shows them as feelings
 * (words); whether numbers work better is an open question, so all three
 * can be tried (docs/open-questions.md).
 */
export type NeedsDisplay = "words" | "numbers" | "both";

export const AGENT_SETTINGS: { readonly needsDisplay: NeedsDisplay } = {
  needsDisplay: "words",
};
