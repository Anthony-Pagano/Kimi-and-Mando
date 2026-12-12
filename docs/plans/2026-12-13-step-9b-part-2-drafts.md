# Step 9b, part 2: his own videos, in his world

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** when Mando finishes filming, he writes the video and it becomes a draft. When he posts one, it's checked, the dice pick the result, and the real video is made into a folder. Nothing is sent anywhere.

**Architecture:** the world's rules stay free of AI. When filming ends the world only holds the *footage*, and when posting ends it holds the video he's *posting*. Right after each tick the agents' loop does the AI part (write the video, or check it) and hands the answer back through a plain world rule. Both wait in the world's state, so a restart or an AI outage just means trying again next tick. The server makes the video files in a separate program, so a slow or stuck one can't touch the world.

**Tech Stack:** TypeScript, Zod, Vitest; Node's `child_process`. No new packages.

**Spec:** `docs/design/instagram.md`.

## Global constraints

- Practice only: no code here talks to Instagram or any other service, apart from his usual AI model.
- Thoughts never cross between the agents. Kimi learns a video's title once he posts it, not before.
- Numbers in `DIALS.video`; server settings in `SERVER_SETTINGS.videos`.
- At most 5 drafts. One retry for a bad reply. Nothing is posted unless the check ran and passed.
- Videos are made only for posts in real time with the real AI, or when asked for with `--videos`.
- Old saves are refused: `SAVE_VERSION` and `PROTOCOL_VERSION` go to 2.
- Commits: the author only.

## Choices made here (provisional)

- **A refused video is gone** until step 9c, which lets him fix or bin it. Otherwise five refused ones would stop him filming for good.
- **AI outage:** the footage or the post waits and is tried again every tick. A *bad* reply, after its retry, means the footage was no good.
- **He can't film** while footage waits, nor post while one is being posted.
- **Payouts stay as they are** (flop, decent, viral). The five tiers come in step 9e.

## Review focus

1. The AI is down as filming or posting ends: nothing is lost, nothing is posted unchecked.
2. The server restarts halfway through making a video: it's made again, once.
3. A video that hangs or keeps failing: the next one is still made, and the world never waits.
4. He posts the second of two drafts: the right one goes, and both memories lose the right filming.
5. A title with quotes, emoji or slashes: the file still gets a safe name.

---

### Task 1: The check before posting

**Files:** create `prompts/video-check.md`, `packages/agents/src/content/check-video.ts` and its test, `packages/agents/src/config/banned-words.ts`; modify `prompt/load-prompt.ts`, `prompt/prompt-file.ts`, `content/write-video.ts`, `packages/shared/src/shot-list.ts`.

**Produces:**
- `videoCheckSchema = { ok: boolean, reason: string }` (shared).
- `checkVideo(client, file: PromptFile, list: ShotList): Promise<VideoVerdict>`, `VideoVerdict = { verdict: "fine" } | { verdict: "refused", reason } | { verdict: "notChecked", reason }`.
- `againstTheRules(list): string | null`: links, `@` tags, banned words.
- `WrittenVideo`'s failure gains `unreachable: boolean`: the AI couldn't be reached, as opposed to a bad reply.
- `VideoTools { client, prompts: { idea, script, check }, lessons }`, `loadVideoTools(client): VideoTools`.

- [ ] Tests: a link, an `@name` and a banned word are refused in the title, a line, the words on screen and the caption, without an AI call; `"Scunthorpe"`-style words and an email-free "@" alone aren't; an AI "no" is refused with its reason; a bad reply is asked again once, then `notChecked`; a failing AI is `notChecked`; the prompt holds every word of the video and none of his memories. `writeVideo`: `unreachable` is true for a failing call and false for a bad reply.
- [ ] Watch them fail, build it, watch them pass, commit.

### Task 2: Drafts in the world

**Files:** modify `packages/shared/src/world.ts`; create `packages/sim/src/content/videos.ts` and its test; modify `sim` `finish-action.ts`, `start-action.ts`, `check-action.ts`, `kimi-actions.ts`, `rules.ts`, `create-world.ts`, `tick.ts`, `dials.ts`, `demo/print-day.ts` and their tests; `agents` `mando-view.ts`, `kimi-view.ts`; `viewer` `behind-scenes.ts` and whatever else reads the old counts.

**Produces:**
```ts
interface Footage { filmedAt: EpochMs; mess: number; kimisIdea: string | null }
interface Draft { filmedAt: EpochMs; mess: number; fromKimisIdea: boolean; list: ShotList }   // filmedAt says which one it is
interface ContentStats { followers; followersAtLastCheck; footage: Footage | null; drafts: readonly Draft[]; posting: Draft | null }
Boosts.idea?: string              // her words, kept with the filming
ActionRequest.video?: number      // which draft to post, counting from 1
makeDraft(world, list: ShotList | null): StepResult     // null: the footage was no good
publishVideo(world, random): StepResult                 // the dice, as before
refuseVideo(world, reason: string): StepResult
toPost(world): Draft | null       // the one he has finished posting, ready to be checked
videosWaiting(world): number      // footage, drafts and the one being posted
```
Events: `videoFilmed { at, filmedAt, title }`, `filmingFailed { at }`, `videoRefused { at, filmedAt, title, reason }`; `contentPosted` gains `filmedAt` and `title`.

- [x] Tests: filming leaves footage with the time, the mess and Kimi's words; `makeDraft` turns it into a draft, or with `null` into nothing; posting takes the chosen draft out of the list at once; with one draft no choice is needed, with two he must say; `publishVideo` pays by the dice, with her odds when it was her idea; `refuseVideo` pays nothing; filming is refused with 5 drafts or with footage waiting; posting is refused while one is being posted; Kimi's idea is refused while any video waits; an eviction keeps the drafts.
- [x] Watch them fail, build it, keep `main`'s Kimi tests passing, commit.

### Task 3: The loop, the memories and the feed

**Files:** create `packages/agents/src/brain/video-work.ts` and its test; modify `run-both.ts`, `describe-event.ts`, `long-term.ts`, `feed.ts`, `samples.ts`, `run-live.ts`, `run-summary.ts`; `server` `game.ts`, `scripted.ts`, `store.ts`; `shared/protocol.ts`; `viewer` `describe.ts`.

**Produces:**
- `videoWork(world, mind, videos: VideoTools, random): Promise<StepResult & { posted: Draft | null }>`: writes waiting footage, then checks a finished post.
- `StepOptions.videos: VideoTools`, `StepOptions.onPosted?: (video: Draft) => void`.
- `BigMoment.video?: EpochMs`: the video a memory is about. Posting or refusing it replaces the filming of that same video, in both memories.
- `feed.event(event, world)`.

- [x] Tests: filming to draft to post in one run, with both memories; the second of two drafts takes out the right filming; a failing AI keeps the footage and the next step writes it; a failing check posts nothing and the next step tries again; a refusal is remembered by both; Kimi's idea reaches the writing and her prompt never holds the script; the events reach the viewer's update; a save made halfway carries on.
- [x] Watch them fail, build it, bump both versions, write new samples, commit.

### Task 4: He picks which one to post

**Files:** modify `shared/agent-response.ts`, `agents` `mando-turn.ts`, `mando-view.ts`, `prompts/mando.md`, tests.

- [x] Tests: the reply may carry `video`; `null` and `0` count as not given; his prompt lists the titles by number beside `postContent`; the chosen one is posted; a wrong number is refused with a reason he sees.
- [x] Watch them fail, build it, commit.

### Task 5: Making the files

**Files:** create `packages/server/src/video-queue.ts`, `packages/server/src/run-video-maker.ts` and tests; modify `args.ts`, `game.ts`, `main.ts`, `settings.ts`, `.gitignore` if needed.

**Produces:** `openVideoQueue({ folder, make, waitsMs, say }): { add(video: Draft): void; stop(): Promise<void>; idle(): Promise<void> }`, `type Make = (job: { list: string; out: string; time: string; mess: number }, stop: AbortSignal) => Promise<void>`, `runVideoMaker(longestMs): Make`.

- The folder is the queue: `<date>-<time>-<title>.json` is a video to make, and it's done once the `.mp4` is beside it. After its last try it's renamed to `.failed.json`.
- `runVideoMaker` starts `packages/video/src/main.ts` as a program of its own at low priority, and stops it and its browser after `longestMs`.

- [x] Tests: one at a time, in order; a failure is tried again after a wait, then set aside, and the next one is made; what was waiting is made after a restart; stopping stops the one being made and leaves it waiting; odd titles get safe names; the maker is stopped when it takes too long, children too (with a small stand-in program).
- [x] Watch them fail, build it, commit.

### Task 6: Check it for real, and hand over

- [ ] A live run with the real AI in fast-forward until he has filmed and posted; read what he wrote and what both remember.
- [ ] One real video made by the server from a post, watched in stills.
- [ ] Full tests and typecheck; a fresh review of the whole part; fix what matters; docs; commit; stop for the author.
