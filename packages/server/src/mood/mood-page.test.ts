import { MOOD_MEASURES, type Mood } from "@kimi-mando/agents";
import { describe, expect, it } from "vitest";
import type { MoodNight } from "./mood-file";
import { moodBody } from "./mood-page";

const mood = (points: number, why = "He tried."): Mood => ({ score: points * 25, answers: MOOD_MEASURES.map((measure) => ({ measure, question: `About ${measure}?`, answer: `answer ${points}`, points, why })) });
const night = (date: string, kimi: number | null, recentOnly: number | null = 3): MoodNight => ({ date, kimi: kimi === null ? null : mood(kimi), recentOnly: recentOnly === null ? null : mood(recentOnly) });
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

  it("puts better feelings higher up", () => {
    const [line = ""] = herLines(moodBody([night("2026-12-23", 0), night("2026-12-24", 4)]));
    const [low, high] = [...line.matchAll(/[ML][0-9.]+ ([0-9.]+)/g)].map((match) => Number(match[1]));
    expect(low).toBeGreaterThan(high ?? Infinity);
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
    const nasty: MoodNight = { date: "2026-12-24", kimi: mood(1, `<script>alert("x")</script>`), recentOnly: null };
    const html = moodBody([night("2026-12-23", 4), nasty]);
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;");
    expect(html.indexOf("answer 1")).toBeLessThan(html.indexOf("answer 4"));
    expect(html).toContain("About Trust?");
    expect(html).toContain("No usable answer");
  });
});
