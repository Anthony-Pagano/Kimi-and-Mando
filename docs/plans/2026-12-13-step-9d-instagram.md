# Step 9d: Instagram, with the lock

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In a live game, a video Mando posts is made, stored online, and published on Instagram by itself, once and only once. Everywhere else, nothing can reach Instagram.

**Architecture:** the world only knows that a video is on its way up, and asks at every tick how it went. An uploader on the server does the work, one small step at a time, and writes down each step before and after it. It only ever touches videos that a saved, live world says are on their way up. So there's no list to keep in step with the world, and a restart carries on.

**Tech stack:** Node's own `fetch`; `aws4fetch` (free, no dependencies) to sign the storage requests.

**Spec:** `docs/design/instagram.md`, "Posting is off until the server is up", "Uploading" and "Running by itself".

## Global constraints

- Practice is the default and makes no request to Instagram or the storage. A test checks this.
- Live needs all of: `INSTAGRAM_POSTING=live` in the server's real environment (not from `.env`), real time, and the real AI.
- A game is practice or live for good, from its start. Going live means a new game.
- All tests run against a fake Instagram on this computer. No real request, no real key.
- No key or token in a log, a save, an error or a commit.
- Kimi never hears the title of a video before it's up.
- Commits: the author only.

## Choices made here (provisional)

- **An extra lock:** live mode refuses to start until step 9e is built, because a live game has no dice and would have no results yet.
- **`INSTAGRAM_POSTING` is read before `.env` is loaded**, so a copied `.env` can never switch posting on.
- **A video is told from the others by when he posted it** (`postedAt`). Posting the same draft again after a failure is a new upload.
- **Instagram is asked once a minute** whether it has finished with a video, not every 10 seconds: that's what Meta recommends.
- **Once publishing has been tried, the video isn't given up on until Instagram says what became of it.** Containers expire after a day, so that ends by itself.
- **No spending cap for the checks.** At most 2 uploads a day, so they can't cost much. A credit limit on the OpenRouter key covers all the AI calls, and better.
- **What's on its way up counts towards his 5 videos** (it may come back), but doesn't stop Kimi writing her next idea.

## Review focus

1. The server stops, or the network drops, at any point: nothing is published twice and nothing is lost.
2. Any way to reach Instagram from a practice game, a fast-forward, a test, a copied save or a copied `.env`.
3. The token or a storage key appearing in a log, an error, a save or a file that isn't git-ignored.
4. Instagram is down, the login dies or the account is locked: the world carries on, he's told, and it recovers by itself if it can.
5. Catching up after days off: no burst of old posts.

### Task 1: The rules of the world

**Files:** `shared/src/world.ts`; `sim/src/content/going-up.ts` (new) and its test; `sim/src/` `content/videos.ts`, `actions/check-action.ts`, `world/create-world.ts`, `world/rules.ts`, `config/dials.ts`, `index.ts`.

```ts
interface LiveInstagram { goingUp: readonly Draft[]; working: boolean; sent: { date: string; count: number } }
ContentStats.live: LiveInstagram | null           // null: a practice game
createWorld(startTime, live = false)
sendVideo(world): StepResult                      // checked: posting -> goingUp, counts it; event videoSent
videoIsUp(world, postedAt): StepResult            // event videoUp
sentVideoFailed(world, postedAt): StepResult      // back among his drafts; event uploadFailed
setWorking(world, working): WorldState
DIALS.video.maxPostsPerDay = 2
```

- [x] Tests first: sending keeps `postedAt`, counts for that Sydney day and starts again the next; posting isn't offered when it isn't working or after 2 in a day, though editing is; up and failed; a failed one comes back in its place without `postedAt` and can be posted again; filming counts what's going up and Kimi's idea doesn't; a practice world has no `live`.
- [x] Build it.

### Task 2: Both of them, and the viewers

**Files:** `agents/src/` `brain/video-work.ts`, `brain/run-both.ts`, `brain/describe-event.ts`, `memory/long-term.ts`, `perception/mando-view.ts`, `protocol/feed.ts`; `viewer/src/ui/describe.ts`, `live-status.ts`; `server/src/` version numbers and fingerprints; samples.

```ts
interface Instagram { working(worldTime: EpochMs): boolean; outcome(video: Draft): "up" | "failed" | null }
StepOptions.instagram?: Instagram                 // missing: a live world can't post
```

- [x] Tests first: a live world never rolls the dice or pays; it's sent, then up or back; Kimi's prompts hold the title only once it's up; both memories follow it; he's told when Instagram isn't working; viewers get no scripts of what's going up; no speed buttons for a live world.
- [x] Build it. Save, past and protocol versions go to 4.

### Task 3: Talking to Instagram and the storage

**Files:** `server/src/instagram/` `api.ts`, `login.ts`, `storage.ts`, each with a test; `server/src/test-helpers/fake-instagram.ts`; `server/src/settings.ts`.

```ts
class InstagramError extends Error { blocked: boolean }     // blocked: the login or the account, not the video or the network
createInstagramApi({ baseUrl, token(): string }): { me(), createReel(), status(), publish(), latest(), renew() }
openLogin({ path, firstToken, ... }): { token(), renewIfDue() }
createStorage({ ... }): { url(name), put(name, file), remove(name) }
```

- [x] Tests first, against the fake: the exact requests; every kind of error; no token in any message; a slow answer is cut off; the renewed token is kept (readable only by its owner) and used after a restart; a new first token replaces a stored one; the signed upload arrives whole.
- [x] Build it.

### Task 4: The uploader

**Files:** `server/src/instagram/uploader.ts` and its test.

```ts
openUploader({ folder, make, api, login, storage, say, now, ... }): Instagram & { send(goingUp: readonly Draft[]): void; stop(): Promise<void> }
```

- [x] Tests first: the whole way up; stopped and reopened after every single step, it's published exactly once; a publish whose answer is lost, both when it went through and when it didn't; a container that fails or expires; given up after 24 hours, and not while a publish is unsettled; a blocked login stops posting, says so once and recovers; a video the world doesn't claim is never touched; files are deleted after a week.
- [x] Build it.

### Task 5: The lock

**Files:** `server/src/instagram/mode.ts` and its test; `server/src/main.ts`, `game.ts`, `pace.ts`.

```ts
isLive(request: { posting: string | undefined; scripted: boolean; speed: Speed | null; saved: SavedGame | null }, ready: boolean): boolean   // throws with what to do
```

- [x] Tests first: every mix of conditions; a live save without the switch, and a practice save with it, both refuse to start; viewers can't change a live game's speed; the uploader hears of a video only after the save; a practice game opens nothing.
- [x] Build it.

### Task 6: Check it all, and hand over

- [x] A whole live game against the fake: filmed, posted, made for real by the video program, stored, published.
- [x] Docs: `instagram.md` (status, one-time setup as a checklist), `dials.md`, `server-protocol.md`, `memory.md`, `tech-stack.md`, `decisions.md`, `progress.md`, `.env.example`.
- [x] Full tests and typecheck; one fresh review; fix what matters; stop for the author.
