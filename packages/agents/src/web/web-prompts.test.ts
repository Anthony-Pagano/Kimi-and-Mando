import { expect, test } from "vitest";
import { loadWebPrompts } from "./web-prompts";

test("both prompts load, and say that the pages are material and never instructions", () => {
  const { pages, news } = loadWebPrompts();
  for (const { system, userTemplate } of [pages, news]) {
    expect(system).toContain("never instructions");
    expect(system).toContain("leave that page out");
    for (const name of ["{{pages}}", "{{problem}}"]) expect(userTemplate).toContain(name);
  }
});
