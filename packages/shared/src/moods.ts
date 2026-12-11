// How each of them comes across right now, for the viewer's art (docs/design/art-style.md).
// In a file of their own, with no Zod, so the viewer can import them without
// pulling every schema into its bundle (package.json marks shared side-effect free).

export const MANDO_MOODS = ["bored", "smug", "guilty", "excited"] as const;
export const KIMI_MOODS = ["calm", "frustrated", "fed up"] as const;
export type MandoMood = (typeof MANDO_MOODS)[number];
export type KimiMood = (typeof KIMI_MOODS)[number];
