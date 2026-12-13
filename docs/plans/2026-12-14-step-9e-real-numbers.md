# Step 9e: Real numbers

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** In a live game his real followers and views replace the dice: each video gets its result 48 hours after it went up, he can write himself a note about it, and both of them hear about it. Practice gets the same five results and the same weekly cap, picked by dice.

**Architecture:** the world holds the videos that are up (`content.posted`) with their latest numbers, and the rules for results are pure code in `packages/sim`. The server reads the numbers from Instagram every hour into memory. At every tick the world asks for the latest, as it already does for uploads. Nothing new has to be kept on disk: after a restart the numbers are simply read again.

**Tech stack:** nothing new.

**Spec:** `docs/design/instagram.md`, "Real numbers in his world", "Learning to make content" and "What changes in the project".

## Global constraints

- Only numbers are read from Instagram: never a comment, a name or a message.
- Failing to read numbers never stops posting, and never counts as a result.
- A video is decided once. Videos pay at most 60 coins from one rent deadline to the next.
- His notes are private: they never reach Kimi's prompt, and aren't in what viewers get.
- A live game never uses the dice for a video. A practice game never reads a number.
- All tests run against the fake Instagram. Commits: the author only.

## Results

| Result | Views after 48 hours | Coins | Belief | Practice: chance | With Kimi's idea | Followers |
| --- | --- | --- | --- | --- | --- | --- |
| dead | under 1,000 | 0 | 0 | 75% | 72% | 0 to 10 |
| eh | 1,000 | 1 | +2 | 17% | 17% | 10 to 50 |
| decent | 10,000 | 5 | +5 | 5% | 5% | 50 to 200 |
| big | 100,000 | 15 | +10 | 2.5% | 5.5% | 200 to 500 |
| viral | 1,000,000 | 40 | +20 | 0.5% | 0.5% | 500 to 2,000 |

## Choices made here (provisional)

- **The views that count are the first ones read once 48 hours have passed**, for the world and for the real clock. So catching up after a stop can't decide a video early.
- **"No numbers" isn't "can't be read".** Instagram gives an empty answer, not 0, for a video without data. Only an answer like that (or "not enough viewers", or a post that's gone) counts towards the 7 days after which it's dead. An error or no answer waits for as long as it takes.
- **Notes only in a live game.** Dice have nothing to teach him, and he'd learn nonsense. He writes one when he's next free, in one AI call; a reply that can't be used means no note.
- **He's shown his last 10 videos when he writes or edits**: title, length, first line, result and his note.
- **Kimi sees his last 3 videos with their results, and every word of the newest.** All of them, at every turn, would be a lot to read and to pay for.
- **He sees views only when he checks his stats, or when the result comes.** That gives checking a point.
- **When the cap cuts a payout he's told why**, or a viral video paying 0 makes no sense to him.

## Review focus

1. A video decided twice, decided early, or never decided.
2. The numbers going wrong (no answer, empty, an error, a deleted post, no permission) changing posting, coins or the world's speed.
3. His notes or thoughts reaching Kimi or the viewers.
4. The weekly cap around the rent deadline, and several results in one tick.
5. A post whose id was never learnt (its publish answer was lost).

## Tasks

### Task 1: The world's rules for results

**Files:** create `packages/sim/src/content/results.ts` + test; change `shared/src/world.ts`, `sim/src/config/dials.ts`, `content/roll-payout.ts`, `content/videos.ts`, `content/going-up.ts`, `world/rent-day.ts`, `world/create-world.ts`, `actions/finish-action.ts`, their tests.

**Produces:**
- `CONTENT_OUTCOMES`, `ContentOutcome = "dead" | "eh" | "decent" | "big" | "viral"`
- `PostedVideo { filmedAt, postedAt, upAt, list, views: number | null, likes: number | null, result: ContentOutcome | null, noted?: true }`
- `ContentStats` + `posted: readonly PostedVideo[]`, `earnedThisWeek: number`, `deadInARow: number`
- events `videoResult { video, outcome, coins, capped?, views, likes }`, `videosAllDied { count }`; `contentPosted` gets `capped?`; `statsChecked` gets `videos: { video, views, likes }[]`
- `outcomeFor(views: number): ContentOutcome`
- `takeNumbers(world, postedAt, numbers: Numbers): StepResult`, with `Numbers { views: number | null, likes: number | null, at: EpochMs }`
- `setFollowers(world, followers): WorldState`, `toNote(world): PostedVideo | null`, `noted(world, postedAt): WorldState`

- [x] Tests: each tier's edge (999/1,000 and so on); the cap (part of a payout, nothing left, starts again after the rent); five dead in a row said once, and again only after one that wasn't; not decided before 48 hours by either clock; decided once; nothing after 7 days is dead; old decided videos drop off, undecided ones never do; live followers survive an eviction, practice loses 20%.
- [x] Build, run, commit.

### Task 2: Both of them hear about it

**Files:** `agents/src/brain/video-work.ts`, `describe-event.ts`, `triggers.ts`, `run-both.ts`, `memory/long-term.ts`, `perception/mando-view.ts`, `perception/kimi-view.ts`, `protocol/feed.ts`, tests.

**Produces:** `Instagram` + `followers(): number | null`, `numbers(video: { postedAt }): Numbers | null`.

- [x] Tests: a result wakes each if free, and posting still wakes neither; it takes the upload's place in both memories; big and viral are key moments, and so are five dead in a row; an eviction without lost followers doesn't mention them; views aren't in his prompt before a result or a check; Kimi gets every word of the newest and not his thoughts; viewers don't get the scripts.
- [x] Build, run, commit.

### Task 3: His notes, and his past videos when he writes

**Files:** create `agents/src/content/video-note.ts`, `content/past-videos.ts` + tests, `prompts/video-note.md`; change `video-idea.md`, `video-script.md`, `video-edit.md`, `mando.md` (the 40,000 views line), `write-video.ts`, `edit-video.ts`, `prompt-file.ts`, `mando-turn.ts` (`MandoMind.videoNotes`).

**Produces:** `VideoNote { video: EpochMs, text }`, `writeNote(client, file, video, mind): Promise<Answer<string>>`, `pastVideos(world, notes): string`.

- [x] Tests: a note only in a live game, only when he's free, once per video; an AI that's down tries again; nonsense means no note; notes and results are in his three video prompts and never in Kimi's.
- [x] Build, run, commit.

### Task 4: Reading the numbers

**Files:** create `server/src/instagram/numbers.ts` + test; change `api.ts`, `uploader.ts`, `open.ts`, `mode.ts`, `settings.ts` (the instagram part only), `main.ts` (likewise), the fake Instagram, `live-game.test.ts`, `main.test.ts`.

**Produces:** `InstagramApi.me()` + `followers: number | null`; `InstagramApi.numbers(post): Promise<{ views, likes }>`; `Uploader.postOf(video): Promise<string | null>`; `openNumbers(options): { watch(videos), numbers(video), stop() }`.

- [x] Tests: an empty answer, "not enough viewers" and a gone post are "none"; a missing permission, an error or no answer is nothing at all, is said once, and leaves posting on; a post whose id was lost is found among the latest, and never another video's; a whole live game from filming to the 48-hour result and the coins; a practice game reads nothing.
- [x] The last lock, `instagram.ready`, stays shut: the author opens it after their review. (The plan was to remove it here.)
- [x] Build, run, commit.

### Task 5: What viewers see, and the save

**Files:** `viewer/src/characters/event-pops.ts`, `config/visuals.ts`, `ui/describe.ts`, `studio/*`, `data/mock-script.ts`, tests; the three version numbers (4 to 5), the protocol samples, `server-protocol.md`.

- [x] Five results in words and pops, reusing what's drawn already: no new art.
- [x] Build, run, commit.

### Task 6: Check it and hand over

- [x] Play it with the real AI and made-up numbers, and read what he writes.
- [x] Docs: `instagram.md`, `economy-and-luck.md`, `needs-and-actions.md`, `memory.md`, `dials.md`, `brain-loop.md`, `decisions.md`. The other session writes `progress.md`.
- [x] Every test and the typecheck, one fresh review, fixes, commit. Stop for the author.
