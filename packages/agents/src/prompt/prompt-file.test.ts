import { describe, expect, it } from "vitest";
import { KIMI_PLACEHOLDERS, MANDO_PLACEHOLDERS, fillTemplate, parsePromptFile } from "./prompt-file";
import { loadPrompt } from "./load-prompt";

const FILE = `<!-- STABLE PART: cached -->

You are Mando.

<!-- CHANGING PART: filled in by code. -->

It's {{day}}. You have {{money}} coins.`;

describe("parsePromptFile", () => {
  it("splits at the CHANGING PART marker and drops the comments", () => {
    const { system, userTemplate } = parsePromptFile(FILE);
    expect(system).toBe("You are Mando.");
    expect(userTemplate).toBe("It's {{day}}. You have {{money}} coins.");
  });

  it("needs the CHANGING PART marker", () => {
    expect(() => parsePromptFile("You are Mando. {{day}}")).toThrow("CHANGING PART");
  });

  it("rejects placeholders the code doesn't know, naming them", () => {
    expect(() => parsePromptFile(`${FILE} {{mood}} {{dya}}`)).toThrow(/mood.*dya/);
  });
});

describe("the author's real prompt files", () => {
  it("Mando's and Kimi's each use only their own placeholders", () => {
    expect(() => parsePromptFile(loadPrompt("mando"), MANDO_PLACEHOLDERS)).not.toThrow();
    expect(() => parsePromptFile(loadPrompt("kimi"), KIMI_PLACEHOLDERS)).not.toThrow();
  });

  it("an agent's prompt can't use the other's placeholders", () => {
    expect(() => parsePromptFile(loadPrompt("kimi"), MANDO_PLACEHOLDERS)).toThrow(/points_left/);
  });
});

describe("fillTemplate", () => {
  it("replaces every placeholder", () => {
    const { userTemplate } = parsePromptFile(FILE);
    expect(fillTemplate(userTemplate, { day: "Wed 16 Dec", money: "30" })).toBe("It's Wed 16 Dec. You have 30 coins.");
  });
});
