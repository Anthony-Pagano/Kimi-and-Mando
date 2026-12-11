# Step 8: World Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow `docs/workflow.md` and `docs/plans/autonomous-run.md`.

**Goal:** the apartment runs on its own.
- A world server keeps the game going, in real time or fast-forward.
- It saves after every tick, so it carries on after a restart exactly where it stopped.
- It streams the world to the 3D viewer over the agreed protocol.

**Architecture:**
- `runBoth`'s loop becomes a stepper: `RunState` is plain data and `stepRun` does one tick. `runBoth` stays, as a loop over it.
- The new `packages/server` holds a `Game`: the run state, saveable dice, the feed and the speed.
- A JSON store saves the game; a loop paces the ticks; a WebSocket server speaks `server-protocol.md`.

**Spec:**
- `docs/design/server-protocol.md`;
- `docs/design/premise-and-world.md` (real time, 5-minute ticks, fast-forward);
- `docs/design/brain-loop.md` (the world server is the only path between the agents);
- `docs/design/tech-stack.md`.

## Global Constraints

- Thoughts stay private on the wire: the viewer may see both agents' thoughts, but nothing the viewer sends reaches an agent. The only thing accepted from a viewer is `setSpeed`, checked with Zod.
- Same logic in real time and fast-forward (`packages/sim/CLAUDE.md`): only the waiting differs.
- The key is never printed, even in errors. Save files never hold it.
- Every number goes in `DIALS` (the port is a server setting, not a game dial).

## Rulings (provisional: made while the author was away)

1. **Save as a JSON file for now, not Postgres.** Postgres isn't installed here (no Docker either). The game is saved to `data/game.json` (git-ignored) after every tick, written to a temp file and then renamed, so a crash mid-write can't corrupt it. A `GameStore` interface (`load`, `save`) means Postgres can replace it without touching the rest.
2. **A restart continues exactly.** The save holds:
   - the world;
   - both minds;
   - the lie watch;
   - the conversation state (who has heard what, failures, lines in a row);
   - the four dice states (mulberry32's state is one number);
   - the feed's history and the speed.

   A test checks that a game saved and restored halfway ends identical to one that never stopped.
3. **Real time follows the Sydney clock.** A new real-time game starts at the current time, rounded down to the 5-minute tick. A tick happens once the real time has reached the world's time plus one tick. After a restart, a game that's behind catches up tick by tick, AI included, as fast as the calls allow. Nothing is skipped: rent days in the gap still happen.
4. **Speeds:**
   - **paused:** no ticks.
   - **realTime:** as above.
   - **fastForward:** ticks back to back.

   A speed change takes effect after the current tick finishes. The speed is saved.
5. **The server is the only writer.** One process runs one game; viewers only watch. Updates go to every connected viewer.
6. **A no-AI mode for the viewer:** `npm run server -- --scripted` uses the scripted agents from the protocol samples, so the viewer can test end to end without spending anything.

## Review Focus

1. A viewer sending junk (not JSON, an unknown type, a huge message, `setSpeed` with a bad speed) must change nothing and crash nothing.
2. A save interrupted mid-write (a crash) must leave the last good save loadable.
3. A save file from an older shape, or a corrupt one, should give a clear message, not a stack trace or a silently new game.
4. The AI failing for a while (rate limits) in fast-forward must not spin the CPU or flood the log.
5. A viewer disconnecting mid-update, and many viewers at once.

## Tasks

### Task 1: Saveable dice and the stepper
**Files:**
- `packages/sim/src/util/seeded-random.ts`: `seededDice(state): Dice`, with `Dice { random(): number; state(): number }`. `seededRandom` stays.
- `packages/agents/src/brain/run-both.ts`: `RunState`, `startRun(world): RunState`, `stepRun(state, options): Promise<RunState>`; `runBoth` loops over `stepRun`.

**Tests:**
- dice restored from `state()` continue the same sequence;
- all existing `runBoth` tests pass unchanged;
- a 2-day scripted run saved as JSON at 1 day and restored ends `toEqual` to an unbroken run, with the same `onTurn` records.

### Task 2: The game and its store (`packages/server`)
**Files:**
- `packages/server/package.json`, `tsconfig.json`;
- `src/store.ts`: `GameStore`, `fileStore(path)`, `SavedGame` with `version: 1`;
- `src/game.ts`: `createGame` / `restoreGame`, `game.step()`, `game.hello()`, `game.setSpeed()`, `game.saved()`.

**Tests:**
- save and load round-trip;
- a write interrupted after the temp file leaves the old save;
- a corrupt file or wrong version gives a clear error;
- a restart mid-game is identical to no restart (fake clients, seeded dice);
- updates come out of `step()` in protocol shape.

### Task 3: Pacing and the WebSocket server
**Files:**
- `src/pace.ts`: `nextTickDelay(world, speed, now): number | null` (null when paused) and a loop runner with an injectable clock;
- `src/viewers.ts`: a WebSocket server using `ws`. Each connection gets a `hello`; every update goes to all viewers; incoming messages are parsed with `viewerMessageSchema` (new, in `shared/protocol.ts`).

**Tests:**
- real time waits until the next tick's time, catches up without waiting when behind, and pauses;
- fast-forward doesn't wait;
- a real socket on a random port gets the `hello`, then updates;
- `setSpeed` changes the next clock;
- junk messages change nothing;
- after a viewer sends text, no agent prompt contains it.

### Task 4: `npm run server`, live check with the viewer, docs, review
- [ ] `src/main.ts`: `npm run server -- [--new] [--speed realTime|fastForward|paused] [--seed N] [--port 8787] [--scripted]`; reads `.env` like `npm run live`; saves to `data/game.json`; `data/` goes in `.gitignore`.
- [ ] The restart check by hand: start, stop mid-run, start again, and see it continue.
- [ ] Tell the viewer session the server is up; a live fast-forward end to end with the viewer (scripted first, then real AI if the budget allows).
- [ ] `progress.md`, `decisions.md`, `server-protocol.md` ("Running the server"), `tech-stack.md`.
- [ ] A fresh review, fixes, and a merge if it says go.
