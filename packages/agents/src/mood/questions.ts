// What Kimi is asked every night, from prompts/mood-questions.md: the author
// writes the words, and code turns an answer's place in its list into points.

/** What's measured, in the order she's asked. The page's charts go by these, so they stay when the words change. */
export const MOOD_MEASURES = ["Warmth", "Patience", "Trust", "Hope", "Letting go"] as const;
export type MoodMeasure = (typeof MOOD_MEASURES)[number];

/** Answers to each question. The best is worth one less than this, the next one less than that, and so on down to 0. */
const ANSWERS = 5;
export const MOST_POINTS = ANSWERS - 1;

export interface MoodQuestion {
  readonly measure: MoodMeasure;
  readonly question: string;
  /** The best first. */
  readonly answers: readonly string[];
}

/** An answer as it's compared: capitals, quotes, the kind of apostrophe and a full stop at the end make no difference. */
export const plainAnswer = (answer: string): string =>
  answer.replace(/[‘’]/g, "'").replace(/[“”"]/g, "").trim().replace(/\.+$/, "").trim().toLowerCase();

const wrong = (problem: string): Error => new Error(`prompts/mood-questions.md can't be used: ${problem}`);

/** One part of the file: "## Measure: question", then the answers, each on a line that starts with "- ". */
function parseQuestion(part: string): MoodQuestion {
  const [heading = "", ...lines] = part.split("\n");
  const [, name = "", question = ""] = /^## ([^:]+): (.+)$/.exec(heading.trim()) ?? [];
  const measure = MOOD_MEASURES.find((one) => one === name.trim());
  if (measure === undefined) throw wrong(`"${heading.trim()}" has to be "## ", one of ${MOOD_MEASURES.join(", ")}, ": " and the question.`);
  const answers = lines.filter((line) => line.startsWith("- ")).map((line) => line.slice(2).trim());
  if (answers.length !== ANSWERS) throw wrong(`${measure} needs ${ANSWERS} answers, and it has ${answers.length}.`);
  const twice = answers.find((answer, index) => answers.findIndex((other) => plainAnswer(other) === plainAnswer(answer)) !== index);
  if (twice !== undefined) throw wrong(`${measure} has the answer "${twice}" twice.`);
  return { measure, question: question.trim(), answers };
}

/** The questions in the file, always in the order of MOOD_MEASURES. Throws with what to fix. */
export function parseMoodQuestions(text: string): readonly MoodQuestion[] {
  const [, ...parts] = text.replaceAll("\r\n", "\n").split(/^(?=## )/m);
  const questions = parts.map(parseQuestion);
  return MOOD_MEASURES.map((measure) => {
    const [question, second] = questions.filter((one) => one.measure === measure);
    if (question === undefined) throw wrong(`there's no question for ${measure}.`);
    if (second !== undefined) throw wrong(`${measure} is in it twice.`);
    return question;
  });
}
