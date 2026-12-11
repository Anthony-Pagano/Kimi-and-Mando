import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildMandoPrompt } from "./build-prompt";
import { loadPrompt } from "./load-prompt";
import { parsePromptFile } from "./prompt-file";

describe("buildMandoPrompt", () => {
  it("uses the stable part as the system message and fills the changing part", () => {
    const file = parsePromptFile("You are Mando.\n<!-- CHANGING PART -->\nYou have {{money}} coins.");
    const prompt = buildMandoPrompt(file, { money: "30" });
    expect(prompt.system).toBe("You are Mando.");
    expect(prompt.user).toBe("You have 30 coins.");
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
