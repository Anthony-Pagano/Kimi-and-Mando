import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { sampleRun } from "./samples";

const sample = (name: string) => readFileSync(fileURLToPath(new URL(`../../../../docs/design/protocol-samples/${name}`, import.meta.url)), "utf8");

describe("sampleRun: a scripted Sunday night, no AI", () => {
  it("shows what the viewer has to handle: speech, a note, a refusal, rent day and both reflections", async () => {
    const { hello, updates } = await sampleRun();
    const log = updates.flatMap((u) => u.log);
    const kinds = log.map((e) => (e.kind === "event" ? e.event.type : e.kind === "mind" ? e.mind.outcome : e.kind));
    expect(kinds).toContain("rentPaid");
    expect(kinds).toContain("newWeek");
    expect(kinds).toContain("rejected");
    const words = log.flatMap((e) => (e.kind === "mind" ? [e.mind.words] : []));
    expect(words).toContain("aloud");
    expect(words).toContain("written");
    const reflections = log.flatMap((e) => (e.kind === "reflection" ? [e.reflection.who] : []));
    expect(reflections).toEqual(["mando", "kimi"]);
    expect(hello.backlog).toEqual(log);
    expect(hello.past).toEqual(updates.map(({ state, clock, log }) => ({ state, clock, log })));
  });

  it("sends one update per tick, five game minutes apart", async () => {
    const { updates } = await sampleRun();
    const times = updates.map((u) => u.state.time);
    for (let i = 1; i < times.length; i++) expect((times[i] ?? 0) - (times[i - 1] ?? 0)).toBe(5 * 60 * 1000);
  });
});

describe("docs/design/protocol-samples", () => {
  it("hello.json and updates.jsonl are exactly what sampleRun makes (regenerate with npm run protocol-samples)", async () => {
    const { hello, updates } = await sampleRun();
    expect(JSON.parse(sample("hello.json"))).toEqual(JSON.parse(JSON.stringify(hello)));
    const lines = sample("updates.jsonl").trim().split("\n");
    expect(lines.map((line) => JSON.parse(line))).toEqual(JSON.parse(JSON.stringify(updates)));
  });
});
