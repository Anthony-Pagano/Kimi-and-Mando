import { describe, expect, it } from "vitest";
import { fillTemplate, parsePromptFile } from "./prompt-file";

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

describe("fillTemplate", () => {
  it("replaces every placeholder", () => {
    const { userTemplate } = parsePromptFile(FILE);
    expect(fillTemplate(userTemplate, { day: "Wed 16 Dec", money: "30" })).toBe("It's Wed 16 Dec. You have 30 coins.");
  });
});
