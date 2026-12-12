# Step 9c: he edits his videos, or bins them

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mando can reopen one of his videos at his desk, read it back shot by shot, and change it, leave it or bin it. A video Instagram wouldn't take comes back to him with the reason, instead of being lost.

**Architecture:** the same split as filming and posting. The world's rules only know that he's editing a certain draft. When the action ends, the agents' loop asks the AI what he did (one call) and hands the answer back through a plain world rule. The edit waits in the world's state until then, so a restart or an AI outage loses nothing.

**Spec:** `docs/design/instagram.md`, "Making a video" (Edit) and "Running by itself".

## Global constraints

- Practice only: nothing here talks to Instagram.
- `editVideo`: 30 to 60 minutes (he chooses), at the bedroom desk, energy −5, boredom −5 an hour, a small action.
- One retry for a bad reply. If that fails too, the draft stays as it was.
- Thoughts and scripts never reach Kimi: she never hears the title of a video that isn't up.
- The world's shape changes, so the save, past-day and protocol versions go to 3.
- Commits: the author only.

## Choices made here (provisional)

- **Binning is one of the answers when he edits** (change, keep or bin), not an action of its own, as the design says.
- **A refused video can't be posted again until he changes it.** Sending back the very same list counts as leaving it alone. One whose upload failed can be posted again as it is.
- **An edit the AI can't be reached for waits** up to a game day like the others, then the draft stays as it was. Meanwhile he can't post that one or edit another.
- **The most he can have is 5 in all:** drafts, footage and the one going up, so a refused one always has room to come back.
- **The times he reads back are guesses** (3 words a second), since nothing has been spoken yet.

## Review focus

1. The AI is down as he finishes editing: the draft isn't lost or half changed, and he isn't stuck.
2. A refused video: he can always get out of it, even with 5 of them.
3. Two drafts: the right one is edited, and both memories follow it when it's renamed, binned or posted later.
4. He's evicted, or the server restarts, during an edit.
5. Posting is still offered when his first video can't go up but his second can.

### Task 1: The rules of the world

**Files:** `packages/shared/src/world.ts`; `packages/sim/src/` `config/dials.ts`, `actions/catalogue.ts`, `actions/check-action.ts`, `actions/start-action.ts`, `content/videos.ts`, `world/create-world.ts`, `world/rules.ts`, `demo/print-day.ts`, and their tests.

**Produces:**
```ts
interface Editing { filmedAt: EpochMs; since: EpochMs }      // which draft, and when he sat down
ContentStats.editing: Editing | null
Draft.refused?: string                                       // why Instagram wouldn't take it; gone once he changes it
type VideoEdit = { decision: "change"; list: ShotList } | { decision: "keep" } | { decision: "bin" }
toEdit(world): Draft | null                                  // the one he has finished editing, to be answered for
finishEdit(world, edit: VideoEdit): StepResult
refuseVideo(world, reason): StepResult                       // now puts it back among his drafts
uploadFailed(world): StepResult                              // puts it back as it was
VIDEO_ACTIONS = ["postContent", "editVideo"]                 // the ones where he says which video
```
Events: `videoEdited { video, was }`, `videoLeftAlone { video }`, `videoBinned { video }`, `uploadFailed { video }`.

- [ ] Tests: editing keeps the draft in his list and is answered only once he's done; a change replaces the list and clears the refusal, keeping `filmedAt`, mess and whose idea it was; the same list again is left alone and still refused; keep and bin; a refused one comes back in its old place with the reason and can't be posted, only edited; a failed upload can be posted again; no posting the one being edited; no second edit while one waits; filming counts everything he has; needs and length from the dials; a rule break when the draft he's editing isn't there.
- [ ] Watch them fail, build it, watch them pass.

### Task 2: What he reads and what he answers

**Files:** create `prompts/video-edit.md`, `packages/agents/src/content/edit-video.ts` and its test; modify `shared/src/shot-list.ts`, `prompt/load-prompt.ts`, `prompt/prompt-file.ts`, `content/write-video.ts`.

**Produces:** `readBack(list): string`; `editVideo(client, prompts, draft, memories): Promise<Answer<VideoEdit>>`; `videoEditSchema = { decision: "change" | "keep" | "bin" }`; `VideoPrompts.edit`.

- [ ] Tests: the read-back has every word and choice, when each shot starts and how long it is in all; the prompt holds the draft, why it was refused and his memories; change, keep and bin; a change past the limits is asked for again with the reason; two bad replies and an unreachable AI. The menu, limits and rules are word for word the same in `video-script.md` and `video-edit.md`.
- [ ] Watch them fail, build it, watch them pass.

### Task 3: The loop and the memories

**Files:** `brain/video-work.ts`, `brain/describe-event.ts`, `memory/long-term.ts`, `run/run-summary.ts` and their tests.

- [ ] Tests: filmed, edited and posted in one run, with both memories following it; binned, and neither remembers it as waiting; refused, fixed and posted; AI down, then back; given up on after a day; Kimi's prompts never hold its title or words; restart halfway.
- [ ] Watch them fail, build it, watch them pass.

### Task 4: He chooses to

**Files:** `brain/mando-turn.ts`, `perception/mando-view.ts`, `prompts/mando.md` and tests.

- [ ] Tests: `editVideo` is offered with his videos by number; posting lists only the ones that can go up; he's told which was refused and why, and when he's full; the chosen one is edited.
- [ ] Watch them fail, build it, watch them pass.

### Task 5: The viewer, the server and the docs

**Files:** viewer `visuals.ts` (he types at the laptop), `sign-words.ts`, `describe.ts`, `behind-scenes.ts`; server versions and `scripted.ts`; samples; docs.

- [ ] Tests: every action has a look and a sign; the new events read well; scripts stay out of what viewers get; versions and fingerprints.
- [ ] Watch them fail, build it, watch them pass.

### Task 6: Check it for real, and hand over

- [ ] Live edits with the real AI: a weak draft, a good one, a refused one. Read before and after.
- [ ] A live fast-forward run: does he ever choose to edit, and not too much?
- [ ] Full tests and typecheck; one fresh review; fix what matters; docs; stop for the author.
