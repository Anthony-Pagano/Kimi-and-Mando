# Originality check for Mando's videos

**Approved by the author on 2026-12-14:** a warning and one redo, not a block, compared with a library and not an AI call.

**Goal:** when Mando has written a video, code compares it with every other video of his. If it's too much like one, he's told which, and gets one go at another idea.

## How it compares

A table of 29,528 words and word parts, with 256 numbers for each (`potion-base-8M`, MIT licence, 30 MB). A text's numbers are the sum of its words' numbers, so texts that mean much the same get much the same numbers, whatever words they use. How alike two are is the angle between them: 1 is the same, 0 has nothing to do with it. A video counts half by his idea in a sentence, and half by its title and lines.

## Approaches

Tried on 24 of his real scripts (`logs/*-lessons.md`): four situations, three runs each, two scripts a run. Pairs from different runs only: 48 about the same thing, 216 not.

| Way | Same idea caught with no false alarm | Cost |
| --- | --- | --- |
| Counting shared words | 31 of 48 | Nothing |
| A small AI model on our machine (MiniLM), script only | 45 of 48 | 23 MB, and an engine that takes 85 to 385 MB of memory |
| Word table, script only | 40 of 48 | 31 MB, about 75 MB of memory, plain arithmetic |
| **Word table, idea and script** (chosen) | **47 of 48** | The same |
| Asking the AI | Not tried | A call a video, and it can be down |

It's a small and easy test: four quite different situations, and the two scripts of a run share their idea. So the cut-off (0.55) is a dial.

## What happens

1. He writes a video. Too alike: he's asked once more for an idea, told which video it's like and to leave that one. He writes that instead.
2. If the new one is too alike as well, it's his draft, with the warning on it. If the second go gives nothing he can use, he keeps the first, with its warning.
3. A draft with a warning says so in what he sees, and when he edits it. He can change it, bin it or post it. A changed one is compared again.
4. Compared with: everything that ever went up, what's on its way up, and his other drafts. Not what he binned.
5. No table (it can't be downloaded, say): no check, and the world carries on. It's said once in the log.

Kimi is never told.

## Tasks

- [x] **The world** (`shared/world.ts`, `sim/content/videos.ts`, `going-up.ts`, `dials.ts`): `Draft.idea?`, `Draft.tooMuchLike?` (which video it is, so the warning goes when that one does); `PostedVideo.idea?`. `makeDraft(world, list, about?)` and `finishEdit(world, edit, tooMuchLike?)`. A change sets the warning anew, leaving it alone keeps it. Dials `video.originality: { tooAlike: 0.55, redos: 1 }`.
- [x] **Comparing** (`agents/originality/alike.ts`): `type Meaning = (text: string) => readonly number[]`, `mostAlike(meaning, video, others): { video, score } | null`, `everyVideo(world, made)`, `remembered(made, world)`.
- [x] **The table** (`agents/originality/word-table.ts`): `openWordTable` and `openInBackground`: fetches two files once, refuses any whose SHA-256 isn't ours, reads them.
- [x] **Writing and editing** (`write-video.ts`, `edit-video.ts`, `video-work.ts`, `run-both.ts`, `mando-view.ts`, `video-idea.md`, `video-edit.md`): the redo, the warning. `MandoMind.videosMade` remembers every video that went up, in short.
- [x] **The server** (`main.ts`, `old-saves.ts`): the table in the data folder, opened in the background. Save version 6; version 5 is live, so it's brought up to date. The last game day stays at version 5: viewers are sent nothing new.
- [x] **Docs and one review.**

## Worth a second look

- An old video without an idea; a video with no words at all; emoji only.
- A draft compared with itself, or twice with one that failed to upload.
- Old saves: version 1 and 5 both open, and the last game day with them.
- The table half downloaded, changed, or the network down.
- Kimi's prompt never has his idea or the warning in it.
