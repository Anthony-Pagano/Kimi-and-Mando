import { describe, expect, test } from "vitest";
import { fitText, wrapText } from "./wrap-text";

/** As if every character were 10 wide. */
const measure = (text: string): number => [...text].length * 10;

describe("wrapText", () => {
  test("breaks between words", () => {
    expect(wrapText("turns out rent is every week", 120, measure)).toEqual(["turns out", "rent is", "every week"]);
  });

  test("breaks a word that's too long by itself, losing none of it", () => {
    const lines = wrapText(`so ${"a".repeat(30)}`, 120, measure);
    expect(lines.every((line) => measure(line) <= 120)).toBe(true);
    expect(lines.join("").replace(/ /g, "")).toBe(`so${"a".repeat(30)}`);
  });

  test("no words, no lines", () => {
    expect(wrapText("", 120, measure)).toEqual([]);
  });
});

describe("fitText", () => {
  /** Each character as wide as the letters are big. */
  const measure = (text: string, size: number): number => [...text].length * size;

  test("keeps the letters as big as asked when the words fit", () => {
    expect(fitText("EVERY. WEEK.", 10, 120, 2, 0.9, measure)).toEqual({ size: 10, lines: ["EVERY. WEEK."] });
  });

  test("makes the letters smaller until long words fit the lines there are", () => {
    const { size, lines } = fitText("the rent is due every single week and nobody told me", 10, 120, 2, 0.9, measure);
    expect(lines).toHaveLength(2);
    expect(size).toBeLessThan(10);
    expect(lines.every((line) => measure(line, size) <= 120)).toBe(true);
  });
});
