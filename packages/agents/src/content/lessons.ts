// The lessons Mando can read about making content: one .md file each in
// prompts/content/ (its README says how to add one). He picks by the "Read this
// when" line, so that line is kept apart from the lesson itself.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PROMPTS_DIR } from "../prompt/load-prompt";

export interface Lesson {
  /** The file's name without .md: what he asks for it by. */
  readonly id: string;
  readonly title: string;
  /** When it's useful, from its "Read this when: ..." line. */
  readonly when: string;
  readonly text: string;
}

/** A title line, a "Read this when:" line, then the lesson. */
const LESSON = /^# (.+)\s+Read this when: (.+)\s+([\s\S]+)$/;

/** Every lesson in the folder, in order of name. Throws, naming the file, if one isn't written the right way. */
export function loadLessons(dir: string = join(PROMPTS_DIR, "content")): Lesson[] {
  const files = readdirSync(dir).filter((name) => name.endsWith(".md") && name !== "README.md").sort();
  return files.map((name) => {
    const [, title, when, text] = LESSON.exec(readFileSync(join(dir, name), "utf8").trim()) ?? [];
    if (!title || !when || !text) {
      throw new Error(`prompts/content/${name} needs a first line "# Its title", then a line "Read this when: ...", then the lesson.`);
    }
    return { id: name.slice(0, -".md".length), title, when, text };
  });
}

/** What's on the shelf: each lesson's name and when to read it. */
export function lessonList(lessons: readonly Lesson[]): string {
  return lessons.map(({ id, when }) => `- ${id}: read this when ${when}`).join("\n");
}
