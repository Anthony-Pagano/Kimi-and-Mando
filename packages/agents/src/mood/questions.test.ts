import { describe, expect, it } from "vitest";
import { loadPrompt } from "../prompt/load-prompt";
import { MOOD_MEASURES, parseMoodQuestions } from "./questions";

const REAL = loadPrompt("mood-questions");

describe("the questions for Kimi", () => {
  it("loads the author's file: one question for each measure, with five answers, the best first", () => {
    const questions = parseMoodQuestions(REAL);
    expect(questions.map(({ measure }) => measure)).toEqual([...MOOD_MEASURES]);
    expect(questions[0]).toEqual({ measure: "Warmth", question: "How did you feel talking to Mando today?", answers: ["Happy", "Relaxed", "Not much", "Frustrated", "Angry"] });
    expect(questions.every(({ answers }) => answers.length === 5)).toBe(true);
  });

  it("always gives them in the same order, however the file has them", () => {
    const [intro = "", ...parts] = REAL.split(/^(?=## )/m);
    expect(parseMoodQuestions([intro, ...parts.reverse().map((part) => `${part.trim()}\n\n`)].join(""))).toEqual(parseMoodQuestions(REAL));
  });

  it("says what to fix in a file that can't be used", () => {
    expect(() => parseMoodQuestions(REAL.replace("## Trust:", "## Honesty:"))).toThrow(/Honesty.*Warmth, Patience, Trust, Hope, Letting go/);
    expect(() => parseMoodQuestions(REAL.replace("- Angry\n", ""))).toThrow(/Warmth.*5 answers.*4/);
    expect(() => parseMoodQuestions(REAL.replace("- Angry\n", "- happy.\n"))).toThrow(/Warmth.*happy.*twice/);
    expect(() => parseMoodQuestions(REAL.slice(0, REAL.indexOf("## Letting go")))).toThrow(/Letting go/);
    expect(() => parseMoodQuestions(`${REAL}\n## Hope: Again?\n\n- a\n- b\n- c\n- d\n- e\n`)).toThrow(/Hope.*twice/);
    expect(() => parseMoodQuestions(REAL.replace("## Warmth: How", "## How"))).toThrow(/mood-questions/);
  });
});
