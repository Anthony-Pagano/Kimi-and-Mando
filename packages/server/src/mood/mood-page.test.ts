import { MOOD_MEASURES, type Mood } from "@kimi-mando/agents";
import { describe, expect, it } from "vitest";
import type { MoodNight } from "./mood-file";
import { moodBody } from "./mood-page";

const mood = (points: number, why = "He tried."): Mood => ({ score: points * 25, answers: MOOD_MEASURES.map((measure) => ({ measure, question: `About ${measure}?`, answer: `answer ${points}`, points, why })) });
const night = (date: string, kimi: number | null, recentOnly: number | null = 3): MoodNight => ({ date, kimi: kimi === null ? [] : [mood(kimi)], recentOnly: recentOnly === null ? [] : [mood(recentOnly)] });
/** The lines of the first chart, for her with all her memories. */
const herLines = (html: string): string[] => [...(html.split("</svg>")[0] ?? "").matchAll(/<path class="kimi" d="([^"]*)"/g)].map((match) => match[1] ?? "");

describe("the page about how Kimi feels", () => {
  it("says when there's nothing yet", () => {
    const html = moodBody([]);
    expect(html).toContain("midnight");
    expect(html).not.toContain("<svg");
  });

  it("shows the last score, what her long-term memories add, and a chart for the score and each part", () => {
    const html = moodBody([night("2026-12-23", 4), night("2026-12-24", 2)]);
    expect(html).toContain("50");
    expect(html).toContain("Thu 24 Dec");
    expect(html).toMatch(/25 lower/);
    expect(html.match(/<svg/g)).toHaveLength(1 + MOOD_MEASURES.length);
    for (const measure of MOOD_MEASURES) expect(html).toContain(measure);
    expect(moodBody([night("2026-12-24", 4)])).toMatch(/25 higher/);
    expect(moodBody([night("2026-12-24", 3)])).toMatch(/the same/);
  });

  it("shows the average of all the times she was asked that night, and each answer", () => {
    const html = moodBody([{ date: "2026-12-24", kimi: [mood(1, "First why."), mood(1), mood(2, "Third why.")], recentOnly: [mood(3), mood(4)] }]);
    expect(html).toContain("33 <small>out of 100"); // 25, 25 and 50
    expect(html).toMatch(/55 lower/); // than 75 and 100, so 88
    const said = [...html.matchAll(/<title>([^<]*)<\/title>/g)].map((match) => match[1]);
    expect(said[0]).toBe("Thu 24 Dec\nAll her memories: 33\nOnly recent memories: 88");
    expect(said[1]).toBe("Thu 24 Dec\nAll her memories: 1.3\nOnly recent memories: 3.5");
    expect(html).toContain("3 usable answers: 25, 25, 50.");
    expect(html).toContain("2 usable answers: 75, 100.");
    for (const words of ["First why.", "Third why.", "answer 1", "answer 2"]) expect(html).toContain(words);
    expect(html.match(/About Trust\?/g)).toHaveLength(2); // once for her and once for the copy, not for every time
    expect(moodBody([night("2026-12-24", 2)])).toContain("1 usable answer: 50."); // so a noisy night can be told from the others
  });

  it("puts better feelings higher up", () => {
    const [line = ""] = herLines(moodBody([night("2026-12-23", 0), night("2026-12-24", 4)]));
    const [low, high] = [...line.matchAll(/[ML][0-9.]+ ([0-9.]+)/g)].map((match) => Number(match[1]));
    expect(low).toBeGreaterThan(high ?? Infinity);
  });

  it("shows each part's own points in its own chart, under the right names", () => {
    const parts = (first: number): Mood => ({ score: 10 * first + 5, answers: mood(0).answers.map((answer, index) => ({ ...answer, points: (first + index) % 5 })) });
    const charts = moodBody([{ date: "2026-12-24", kimi: [parts(1)], recentOnly: [parts(3)] }]).split("<svg").slice(1);
    const said = (chart = ""): string | undefined => /<title>([^<]*)<\/title>/.exec(chart)?.[1];
    expect(said(charts[0])).toBe("Thu 24 Dec\nAll her memories: 15\nOnly recent memories: 35");
    MOOD_MEASURES.forEach((measure, index) => {
      expect(charts[index + 1]).toContain(`aria-label="${measure} over time"`);
      expect(said(charts[index + 1])).toBe(`Thu 24 Dec\nAll her memories: ${(1 + index) % 5}\nOnly recent memories: ${(3 + index) % 5}`);
    });
  });

  it("gives each line its own colour and numbers, and puts the nights as far apart as they were", () => {
    const html = moodBody([night("2026-12-20", 4, 0), night("2026-12-21", 4, 0), night("2026-12-24", 4, 0)]);
    expect(html).toContain('var(--kimi)"></i>All her memories');
    expect(html).toContain('var(--recentOnly)"></i>Only recent memories');
    const dots = (name: string) => [...(html.split("</svg>")[0] ?? "").matchAll(new RegExp(`<circle class="${name}" cx="([0-9.]+)" cy="([0-9.]+)"`, "g"))].map((match) => [Number(match[1]), Number(match[2])] as const);
    const [first, second, third] = dots("kimi").map(([x]) => x) as [number, number, number];
    expect(second).toBeGreaterThan(first);
    expect((third - second) / (second - first)).toBeCloseTo(3, 1);
    expect(dots("kimi")[0]?.[1]).toBeLessThan(dots("recentOnly")[0]?.[1] ?? 0); // the better one is higher
  });

  it("leaves a gap for a night without an answer, and for a night that's missing", () => {
    expect(herLines(moodBody([night("2026-12-20", 1), night("2026-12-21", 2), night("2026-12-22", 3)]))).toHaveLength(1);
    expect(herLines(moodBody([night("2026-12-20", 1), night("2026-12-21", 2), night("2026-12-22", null), night("2026-12-23", 3), night("2026-12-24", 3)]))).toHaveLength(2);
    expect(herLines(moodBody([night("2026-12-20", 1), night("2026-12-21", 2), night("2026-12-23", 3), night("2026-12-24", 3)]))).toHaveLength(2);
  });

  it("still shows a night with neighbours missing, as a dot", () => {
    const many = Array.from({ length: 60 }, (_, day) => night(new Date(Date.UTC(2026, 8, 1 + day)).toISOString().slice(0, 10), day % 2 === 0 ? 2 : null, null));
    expect((moodBody(many).split("</svg>")[0] ?? "").match(/<circle class="kimi"/g)).toHaveLength(30);
    expect(moodBody([night("2026-12-24", null, null)])).not.toContain("NaN");
    expect(moodBody([night("2026-12-24", 2)])).not.toContain("NaN");
  });

  it("shows her answers, the newest night first, and never as part of the page", () => {
    const nasty: MoodNight = { date: "2026-12-24", kimi: [mood(1, `<script>alert("x")</script>`)], recentOnly: [] };
    const html = moodBody([night("2026-12-23", 4), nasty]);
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;");
    expect(html.indexOf("answer 1")).toBeLessThan(html.indexOf("answer 4"));
    expect(html).toContain("About Trust?");
    expect(html).toContain("No usable answer");
  });
});
