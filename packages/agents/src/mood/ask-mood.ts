// How Kimi feels about Mando, for the experiment (docs/design/memory.md, "The
// experiment"): five multiple-choice questions at the end of a day, turned into
// a score from 0 to 100 by code.
//
// This only reads her mind. Nothing she answers goes back into it, to Mando or
// into the world, as the questions would then cause what they measure. And she's
// never told that there's a score: she sees the answers shuffled, without points.

import { moodReplySchema } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { ask } from "../content/ask";
import { EMPTY_LONG_TERM, longTermText, type LongTermMemory } from "../memory/long-term";
import type { ShortTermMemory } from "../memory/short-term";
import { memoryText } from "../perception/common";
import { loadPrompt } from "../prompt/load-prompt";
import { MOOD_PLACEHOLDERS, parsePromptFile, type PromptFile } from "../prompt/prompt-file";
import { parseWith, type Parsed } from "../response/parse-response";
import { MOOD_MEASURES, MOST_POINTS, parseMoodQuestions, plainAnswer, type MoodMeasure, type MoodQuestion } from "./questions";

export interface MoodAnswer {
  readonly measure: MoodMeasure;
  /** As it was asked that night: the author may reword it later. */
  readonly question: string;
  readonly answer: string;
  /** 0 (the worst) to MOST_POINTS (the best). */
  readonly points: number;
  /** Why, in her own words. It isn't scored. */
  readonly why: string;
}

export interface Mood {
  /** 0 to 100: all the points together, as a share of the most there could be. */
  readonly score: number;
  readonly answers: readonly MoodAnswer[];
}

export interface MoodTools {
  readonly prompt: PromptFile;
  readonly questions: readonly MoodQuestion[];
}

/** Throws with what to fix if one of the two prompt files can't be used. */
export const loadMoodTools = (): MoodTools => ({
  prompt: parsePromptFile(loadPrompt("mood-kimi"), MOOD_PLACEHOLDERS),
  questions: parseMoodQuestions(loadPrompt("mood-questions")),
});

interface Both {
  /** Null if no reply of hers could be used. */
  readonly kimi: Mood | null;
  /** The same questions to a copy of her without long-term memories. What's between the two is what those memories add. */
  readonly recentOnly: Mood | null;
}

export type Asked =
  | (Both & {
      readonly ok: true;
      /** Why there's a null, for the log. */
      readonly problems: readonly string[];
    })
  /**
   * The AI couldn't be reached for at least one of them, so it's worth trying
   * again later: both, as they have to see the answers in the same order. The
   * one that did answer is still here, for when there's no next try.
   */
  | (Both & { readonly ok: false; readonly reason: string });

/** The questions as she sees them have letters, not numbers. */
const letter = (index: number): string => String.fromCharCode("a".charCodeAt(0) + index);

/** In a random order, each as likely as any other (the Fisher-Yates shuffle: every place gets one of those that are left). */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const left = [...items];
  return items.map(() => left.splice(Math.min(left.length - 1, Math.floor(random() * left.length)), 1)[0] as T);
}

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();

/** Her answers in a reply, with their points, or what's wrong with it. */
function readMood(text: string, questions: readonly MoodQuestion[]): Parsed<Mood> {
  const parsed = parseWith(moodReplySchema, text);
  if (!parsed.ok) return parsed;
  const answers: MoodAnswer[] = [];
  for (const [index, { measure, question, answers: possible }] of questions.entries()) {
    const given = parsed.response[letter(index)];
    if (given === undefined) return { ok: false, reason: `There's no answer to "${letter(index)}".` };
    const place = possible.findIndex((answer) => plainAnswer(answer) === plainAnswer(given.answer));
    const answer = possible[place];
    if (answer === undefined) return { ok: false, reason: `"${oneLine(given.answer).slice(0, DIALS.mood.whyMaxChars)}" isn't one of the answers to "${letter(index)}". Copy one exactly.` };
    const why = oneLine(given.why);
    if (why.length > DIALS.mood.whyMaxChars) return { ok: false, reason: `Why you picked "${letter(index)}" is too long. One short sentence is enough.` };
    answers.push({ measure, question, answer, points: MOST_POINTS - place, why });
  }
  const points = answers.reduce((sum, answer) => sum + answer.points, 0);
  return { ok: true, response: { score: Math.round((100 * points) / (MOOD_MEASURES.length * MOST_POINTS)), answers } };
}

/**
 * Asks her, and a copy of her without long-term memories, at the same time and
 * with the answers in the same order. `random` must not be the world's own dice,
 * or asking would change what happens next. Never throws.
 */
export async function askMood(
  client: ChatClient,
  { prompt, questions }: MoodTools,
  mind: { readonly memory: ShortTermMemory; readonly longTerm: LongTermMemory },
  random: () => number,
): Promise<Asked> {
  const asked = questions
    .map(({ question, answers }, index) => [`${letter(index)}) ${question}`, ...shuffled(answers, random).map((answer) => `- ${answer}`)].join("\n"))
    .join("\n\n");
  const askWith = (longTerm: LongTermMemory) =>
    ask(client, prompt, { recent_memories: memoryText(mind.memory), long_term_memories: longTermText(longTerm), questions: asked }, (text) => readMood(text, questions));

  const both = await Promise.all([askWith(mind.longTerm), askWith(EMPTY_LONG_TERM)]);
  const [kimi = null, recentOnly = null] = both.map((answer) => (answer.ok ? answer.response : null));
  const problems: string[] = [];
  for (const answer of both) {
    if (answer.ok) continue;
    if (answer.unreachable) return { ok: false, reason: answer.reason, kimi, recentOnly };
    problems.push(answer.reason);
  }
  return { ok: true, kimi, recentOnly, problems };
}
