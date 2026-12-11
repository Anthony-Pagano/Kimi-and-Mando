import { describe, expect, it } from "vitest";
import { loadPromptSet } from "./prompt-set";

describe("loadPromptSet", () => {
  it("reads and checks all four prompt files", () => {
    const set = loadPromptSet();
    expect(set.mandoPrompt.userTemplate).toContain("{{long_term_memories}}");
    expect(set.kimiReflectionPrompt.userTemplate).toContain("{{how_it_ended}}");
  });
});
