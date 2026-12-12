// Words that are never in one of Mando's videos, whatever the checker thinks
// (docs/design/instagram.md, "Running by itself"). Only whole words count, with
// their usual endings. The checker looks at what's meant; this is the backstop.

export const BANNED_WORDS: readonly string[] = [
  "fuck", "motherfucker", "shit", "bullshit", "cunt", "cock", "pussy", "whore", "slut", "porn", "porno", "pornography",
  "nigger", "nigga", "faggot", "fag", "tranny", "retard", "spastic", "kike", "chink", "gook", "paki", "abo", "coon", "wog",
  "rape", "rapist", "shitpost", "shitshow", "shithead", "nazi",
];

/** Words so strong, and so unlike any harmless one, that they count in the middle of another word too. */
export const BANNED_ANYWHERE: readonly string[] = ["fuck", "nigger", "faggot"];

/** Endings a banned word may have and still be that word. */
export const BANNED_ENDINGS: readonly string[] = ["s", "es", "d", "ed", "er", "ers", "in", "ing", "ting", "ty"];

/** Harmless things with a banned word in them. */
export const HARMLESS_PHRASES: readonly string[] = ["cocker spaniel", "cocked", "maine coon", "chink of light"];
