# Step 9b, part 1: learning to make content

**Goal:** given an idea or none, Mando reads up to 3 lessons and writes a shot list that can be filmed. The author compares what he writes with and without lessons, as text, before anything is joined to his world.

**Spec:** `docs/design/instagram.md`, "Learning to make content" and "The shot list".

**Not in this part:** the world, drafts, the safety check, or drawing videos. Part 2 does those.

## Constraints

- Lessons only suggest what the shot list's menu can do, and say nothing as fact that the sources don't support.
- Examples in lessons are about other people's lives, so he doesn't copy them as his own.
- A bad reply is asked for once more, with the reason. A second one gives no video. Nothing is quietly fixed.
- Kimi's thoughts never reach these prompts: only what Mando already remembers, and the idea she gave him.
- Numbers live in `DIALS.video`.

## Tasks

- [x] **1. The lessons** (`prompts/content/*.md`, with a `README.md` on adding one and where the advice comes from) **and reading them** (`packages/agents/src/content/lessons.ts`: `loadLessons(dir?): Lesson[]`, `lessonList(lessons): string`, where `Lesson = { id, title, when, text }`). Tests: a file becomes a lesson; `README.md` is skipped; a file with no "Read this when" line is refused by name; the real folder loads.
- [x] **2. Writing a video** (`prompts/video-idea.md`, `prompts/video-script.md`; `packages/agents/src/content/write-video.ts`: `writeVideo(client, prompts, lessons, situation): Promise<WrittenVideo>`). Tests: only the picked lessons reach the second prompt; an unknown lesson, or more than 3, is asked again with the reason; a list past the limits is asked again; two bad replies give no video and the reason; a failed call never throws; every word on the shot menu is in the script prompt.
- [x] **3. The comparison** (`packages/agents/src/run/compare-lessons.ts`, `npm run compare-lessons`): the same situations written with and without lessons, saved to `logs/`. Read them, improve the lessons, and show the author.
