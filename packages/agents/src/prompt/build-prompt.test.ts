import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildMandoPrompt } from "./build-prompt";
import { loadPrompt } from "./load-prompt";
import { RESPONSE_FORMAT } from "./response-format";

describe("buildMandoPrompt", () => {
  it("puts the stable parts in the system message and the view in the user message", () => {
    const prompt = buildMandoPrompt("You are Mando.", "## Now\nIt's late.");
    expect(prompt.system.startsWith("You are Mando.")).toBe(true);
    expect(prompt.system).toContain(RESPONSE_FORMAT);
    expect(prompt.user).toBe("## Now\nIt's late.");
  });
});

describe("loadPrompt", () => {
  it("reads the author's prompt file", () => {
    const dir = mkdtempSync(join(tmpdir(), "prompts-"));
    writeFileSync(join(dir, "mando.md"), "You are Mando.\n");
    expect(loadPrompt("mando", dir)).toBe("You are Mando.\n");
  });

  it("says what to do when the file is missing", () => {
    const dir = mkdtempSync(join(tmpdir(), "prompts-"));
    expect(() => loadPrompt("mando", dir)).toThrow("Write prompts/mando.md first");
  });
});
