import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { lessonList, loadLessons } from "./lessons";

let folder: string;
beforeEach(() => void (folder = mkdtempSync(join(tmpdir(), "lessons-"))));
afterEach(() => rmSync(folder, { recursive: true }));
const add = (name: string, text: string): void => writeFileSync(join(folder, name), text);

describe("loadLessons", () => {
  test("makes a lesson of each file, in order of name", () => {
    add("skits.md", "# Writing a skit\n\nRead this when: you want to act.\n\nOne idea.\n\nThen out.\n");
    add("hooks.md", "# Hooks\nRead this when: you want people to stop.\nStart late.");
    expect(loadLessons(folder)).toEqual([
      { id: "hooks", title: "Hooks", when: "you want people to stop.", text: "Start late." },
      { id: "skits", title: "Writing a skit", when: "you want to act.", text: "One idea.\n\nThen out." },
    ]);
  });

  test("skips the folder's README and anything that isn't a .md file", () => {
    add("README.md", "How to add one.");
    add("notes.txt", "Not a lesson.");
    expect(loadLessons(folder)).toEqual([]);
  });

  test("says which file can't be used, and what it needs", () => {
    add("hooks.md", "# Hooks\n\nStart late.");
    expect(() => loadLessons(folder)).toThrow('prompts/content/hooks.md needs a first line "# Its title", then a line "Read this when: ...", then the lesson.');
  });

  test("reads the real folder, where every lesson is short enough to send", () => {
    const lessons = loadLessons();
    expect(lessons.map(({ id }) => id)).toContain("stop-the-scroll");
    for (const { id, text } of lessons) expect(text.length, id).toBeLessThan(2000);
  });
});

test("lessonList shows when to read each one, and nothing of what's in it", () => {
  const list = lessonList([{ id: "hooks", title: "Hooks", when: "you want people to stop.", text: "Start late." }]);
  expect(list).toBe("- hooks: read this when you want people to stop.");
});
