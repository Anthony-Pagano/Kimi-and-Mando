# Looking back, part 1: the server remembers the day. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A viewer that connects gets the whole world at every step of the last game day, also after the server restarts.

**Architecture:** The feed already closes one update per step and keeps 24 hours of log entries; it now keeps the updates too, as `PastMoment`s, and `hello` carries them as `past`. The server saves them in a file of their own beside the game's save. The viewer ignores `past` until part 2.

**Tech Stack:** TypeScript, Vitest, `ws`.

**Spec:** `docs/plans/2026-12-12-look-back-design.md`, section 1.

## Global constraints

- `PROTOCOL_VERSION` stays 1 and `SAVE_VERSION` stays 1. The save's fingerprint test stays unchanged: today's `data/game.json` must still load.
- The limit is `DIALS.viewer.backlogHours` (24). No second number.
- Snapshots go to viewers only, never into a prompt.
- No AI calls anywhere in this part.
- Commits: the repo's git identity only, with no co-author lines and no mention of AI. No pushing or merging.

## Review focus

- An existing game and no past file (the first run after the upgrade): the game loads, `past` is empty, `backlog` still has its day. Task 2 and the run in task 3.
- A crash between the two saves: moments later than the game's own time are dropped. Task 2.
- A server that was off for more than a day: old moments are dropped before anyone gets them. Task 1.
- A viewer connecting in the middle of a step: that step isn't in `past` and then again in the next update. Task 1.
- `--new` after an old game: none of the old game's day shows up. Task 2 and the run in task 3.

---

### Task 1: The feed and the game keep the day

**Files:**
- Modify: `packages/shared/src/protocol.ts`, `packages/agents/src/protocol/feed.ts`, `packages/server/src/game.ts`
- Regenerate: `docs/design/protocol-samples/hello.json`
- Test: `packages/agents/src/protocol/feed.test.ts`, `packages/agents/src/protocol/samples.test.ts`, `packages/server/src/game.test.ts`

**Interfaces, produced:**
- `interface PastMoment { readonly state: WorldState; readonly clock: Clock; readonly log: readonly LogEntry[] }` in `protocol.ts`; `hello` gains `readonly past: readonly PastMoment[]`.
- `createFeed(initialSpeed: Speed, initialHistory?: readonly LogEntry[], initialPast?: readonly PastMoment[])`, whose result gains `past(): readonly PastMoment[]`.
- `openGame(saved: SavedGame, agents: Agents, past?: readonly PastMoment[]): Game`; `Game` gains `past(): readonly PastMoment[]`.

- [x] **Step 1: Write the failing tests**
  - Feed: two ticks, the first with an event, then `flush()`: `hello(...).past` equals both updates without their `type`, oldest first.
  - Feed: a moment at `START` is gone once an update at `START + 25 h` closes; one exactly 24 hours old stays.
  - Feed: given an `initialPast` at `START`, `hello` with a world at `START + 25 h` has an empty `past`.
  - Feed: `hello` between `tick` and `flush` doesn't hold that step; after `flush` it does.
  - Samples: `hello.past` equals the run's updates without their `type`.
  - Game: after two steps `hello().past` holds both, and a `setSpeed` adds none.
  - Game: the existing "saved halfway" test passes `first.past()` to `openGame`; `second.hello()` still equals `unbroken.hello()`.
- [x] **Step 2: Run them, see them fail** — `npx vitest run packages/agents/src/protocol packages/server/src/game.test.ts`
- [x] **Step 3: Implement.** The feed adds to `past` in `close()`, next to the history, and trims both in `keepRecent`.
- [x] **Step 4: Regenerate the samples** — `npm run protocol-samples`; only `hello.json` changes.
- [x] **Step 5: Run the tests of shared, sim, agents and server, and the typecheck.** All pass.
- [x] **Step 6: Commit** — "The server's hello carries the world at every step of the last game day"

### Task 2: The day survives a restart

**Files:**
- Create: `packages/server/src/write-whole.ts`, `packages/server/src/past-store.ts`, `packages/server/src/past-store.test.ts`
- Modify: `packages/server/src/store.ts` (use `writeWhole`), `packages/server/src/settings.ts`, `packages/server/src/main.ts`

**Interfaces, produced:**
- `writeWhole(path: string, text: string): void`: makes the folder, writes `${path}.tmp`, renames it over `path`. Moved out of `store.ts`, not copied.
- `pastFile(path: string, warn: (message: string) => void): PastStore`, with `load(until: EpochMs): readonly PastMoment[]` and `save(past: readonly PastMoment[]): void`. The file is `{ version: SAVE_VERSION, past }`: whatever changes the world's shape already bumps that version, and then the old snapshots are useless too.
- `SERVER_SETTINGS.pastPath = "data/past-day.json"`.

- [x] **Step 1: Write the failing tests**
  - Loads exactly what it saved.
  - No file: empty, and no warning.
  - Not JSON, another version, or entries without a world: empty, with one warning that names the file and says the game carries on.
  - `load(until)` leaves out moments later than `until` and keeps one exactly at it.
  - A crash: a game and its past are saved, then one more step's past without the game's save. Opened again from both files, `hello().past` ends at the game's own time.
- [x] **Step 2: Run them, see them fail** — `npx vitest run packages/server/src/past-store.test.ts`
- [x] **Step 3: Implement the store, then wire `main.ts`.** Load with the game's time when carrying on; start empty when fresh. Save the past just before every save of the game: after each step, at the end, and for a new game once the port is taken.
- [x] **Step 4: Run the server's tests and the typecheck.** All pass, the save's fingerprint test unchanged.
- [x] **Step 5: Commit** — "Keep the last game day through a restart, in a file of its own"

### Task 3: A light hello, the docs, and a real run

**Files:**
- Modify: `packages/server/src/settings.ts`, `packages/server/src/viewers.ts`, `packages/server/src/viewers.test.ts`
- Modify: `docs/design/server-protocol.md`, `docs/design/dials.md`, `docs/decisions.md`, `docs/progress.md`, `docs/README.md` if it lists plans

**Interfaces:** `SERVER_SETTINGS.compressOverBytes = 1024`, used as `perMessageDeflate: { threshold }`.

- [x] **Step 1: Write the failing test** — a connected viewer's `socket.extensions` contains `permessage-deflate`, and a hello well over the threshold arrives whole.
- [x] **Step 2: Run it, see it fail; implement; run it again.** The test that a 100,000-character message cuts off only its sender still passes: the limit counts the unpacked size.
- [x] **Step 3: Run the real server**, scripted (free), in this worktree, whose `data/` is its own, so the author's is never touched: a full game day, then a restart, then `--new`. Check the number of moments, the size of the hello on the wire, and that a save from before this change loads.
- [x] **Step 4: Update the docs.**
- [x] **Step 5: Tests and typecheck, then commit** — "Compress what viewers are sent, and document the last game day"

### After the review

What changed from the tasks above:

- File errors no longer stop the server: `load` and `save` catch them and warn.
- `load` takes the saved world instead of its time, and leaves out a past that doesn't end at exactly that world. This covers a crash in the opening step (which takes no game time) and an old save put back.
- The past has its own `PAST_VERSION` and fingerprint, since `clock` isn't in the game's save.
- `saveAll` does both saves in order, so a test can check the order.
- `compressOverBytes` is gone: `ws` ignores the threshold with its usual settings, so every message is compressed.
