# Step 5: Fast-Forward Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow `docs/workflow.md` for branches, commits and review.

**Goal:** a whole simulated day runs in a few minutes and leaves a log worth reading. That means:
- every run is saved to a file;
- runs can be repeated with the same luck;
- every rule is checked as the run goes;
- each run ends with a summary;
- the calls that only waste money are trimmed.

This meets the roadmap's "done when": one day's log reads as entertaining, and nothing breaks the rules.

**Architecture:**
- `packages/sim` gains `ruleBreaks(world)`, which checks the world-state rules, and `seededRandom(seed)`, a repeatable random source.
- `packages/agents` gains:
  - an `onTick` hook in `runBoth`;
  - a run summary;
  - `npm run live` saving its log to `logs/`.

**Spec:**
- `docs/design/roadmap.md` (step 5);
- `docs/design/premise-and-world.md` ("Fast-forward mode");
- `prompts/README.md` ("Save the simulation log for each prompt version");
- the step 4 notes in `docs/progress.md`.

## Global Constraints

- Every number goes in `DIALS`.
- The tests make no AI calls.
- The API key never appears in logs.
- Commits: the author is the only author.

## Rulings

1. **Logs are committed.**
   - Logs go to `logs/` at the repo root, named `YYYY-MM-DD-HHMMSS-<hours>h-seed<seed>.log` after the real time of the run.
   - They're the experiment's record and are compared across prompt versions (`prompts/README.md`).
   - Each log's header names the model, seed, hours, and a short fingerprint of each prompt file, so a log can be matched to the prompt version that made it.
2. **Same seed, same luck.** The seed fixes the world's randomness (payouts, stumbling, Kimi's check-in times). The AI's replies still differ between runs, so the same seed means the same luck, not the same story.
3. **While Mando sleeps, Kimi checks in every 2 to 3 hours** (new dial `kimiAsleepCheckMinutes`). He's out or busy otherwise, and then she keeps the 30-to-60-minute check. The live day had her check in every ~40 minutes overnight to think the same thought and wait.
4. **She doesn't re-trigger herself by finishing a talking action** while he can't reply yet (he's mid-action). Her heartbeat still runs. This stops the 6-line monologue during his TV time that the step 4 review found.
5. **Her `wait` option says it's silent:** "- wait (free): say nothing and do nothing for now."
6. **Removed dials:** `observeMando`, `thinkOrReflect` and `prepMeal.fridgeMeals` are no longer used, so they come out of `dials.ts`.

## File map

| File | What it does |
| --- | --- |
| `packages/sim/src/world/rules.ts` | `ruleBreaks(world): string[]`: every world-state rule a run must never break |
| `packages/sim/src/util/seeded-random.ts` | `seededRandom(seed): () => number` (mulberry32) |
| `packages/agents/src/run/run-summary.ts` | `RunStats`, `countTurn`, `summaryLines` |
| `packages/agents/src/run/run-live.ts` | `--seed`; saves the log; summary; rule checks each tick and turn |
| `packages/agents/src/brain/run-both.ts` | `onTick(world, events)` hook |
| `packages/agents/src/brain/triggers.ts` | Kimi's sleep check; no self-trigger after talking while he's busy |
| `packages/agents/src/perception/kimi-view.ts` | The `wait` hint |
| `packages/sim/src/config/dials.ts` | `kimiAsleepCheckMinutes`; dead dials removed |

## Review Focus

1. **A rule break caught in the run, but reported in a way the reader can't find.** It must be counted in the summary and printed where it happens.
2. **Seeded runs that aren't repeatable**, because a stray `Math.random` is still used by the world or by Kimi's check-in draw.
3. **The API key in a log file.** The key must never be written, including in errors.
4. **Kimi going quiet for too long.** With the self-trigger removed, she still has to react to his speech, his finished actions and her heartbeat.

---

### Task 1: World rules checker and seeded randomness

**Files:** Create `packages/sim/src/world/rules.ts` (+ test), `packages/sim/src/util/seeded-random.ts` (+ test). Modify `packages/sim/src/index.ts`.

- [x] Tests:
  - **The starting world breaks no rules.**
  - **Each rule is reported in plain words:**
    - a need or the mess outside 0 to 100;
    - coins below 0;
    - Kimi's points below 0 or above her weekly budget;
    - prepped meals above meals, or meals above the fridge's capacity;
    - more idea videos than unposted videos;
    - gaming while the controller is hidden;
    - scrolling or checking stats without his phone;
    - Mando "away" while not on a shift or a grocery run.
  - **`seededRandom`:**
    - the same seed gives the same sequence;
    - different seeds give different sequences;
    - every value is in [0, 1).
- [x] Implement, check, commit "Check the world's rules and allow seeded runs".

### Task 2: Fewer wasted calls

**Files:** Modify `dials.ts` (+ `dials.test.ts` if needed), `brain/triggers.ts` (+ test), `brain/kimi-turn.ts` (draws the right check length), `perception/kimi-view.ts` (+ test), `docs/design/dials.md`, `docs/design/brain-loop.md`.

- [x] Tests:
  - **While he's asleep, Kimi's check comes 120 to 180 minutes after her last thought.** `kimiTurn` draws it from `kimiAsleepCheckMinutes` when he's asleep, in whole ticks.
  - **`kimiTrigger` doesn't fire for her own finished `talkToMando`** while he's in the middle of watching TV. It still fires on her heartbeat and on his speech.
  - **Her `wait` line** reads "- wait (free): say nothing and do nothing for now".
  - **The removed dials are gone**, and nothing reads them (typecheck).
- [x] Implement, check, commit "Cut Kimi's wasted calls and clarify waiting".

### Task 3: Saved logs, seeds and the run summary

**Files:** Create `packages/agents/src/run/run-summary.ts` (+ test). Modify `brain/run-both.ts` (+ test for `onTick`), `run/run-live.ts`, `README.md`. Create `logs/README.md`.

**Interfaces:**
```ts
export interface RunStats { turns: Record<Agent, Record<TurnRecord["outcome"], number>>; mandoActions: Record<string, number>; kimiActions: Record<string, number>; ruleBreaks: string[] }
export function emptyStats(): RunStats;
export function countTurn(stats: RunStats, who: Agent, record: TurnRecord): RunStats;
export function summaryLines(stats: RunStats, start: WorldState, end: WorldState, realSeconds: number): string[];
```
- [x] Tests:
  - **`countTurn`** counts outcomes per agent, and the actions that went ahead.
  - **`summaryLines`** reports:
    - coins, followers and Kimi's points from start to end;
    - shifts worked and videos posted;
    - AI calls per agent, and the rejected, invalid and failed counts;
    - "Rules broken: none", or each break.
  - **`runBoth` calls `onTick`** once per tick with that tick's world and events.
- [x] Implement `npm run live`:
  - takes `--seed N` (otherwise it picks one and prints it);
  - writes everything it prints to `logs/…log` as well;
  - checks `ruleBreaks` after every tick and turn, printing any break straight away;
  - ends with the summary, including real time taken.
- [x] Check, commit "Save each run's log with its seed and a summary".

### Task 4: A day in fast-forward, docs, review

- [ ] Run `npm run live -- --hours 24`: read the log, report highlights, rule breaks (expect none) and real time taken. Commit the log.
- [ ] Update:
  - `docs/progress.md`;
  - `docs/decisions.md` (the rulings);
  - `prompts/README.md` if the log advice changes;
  - `docs/design/brain-loop.md` (Kimi's sleep check).
- [ ] Get a fresh review of the branch, fix real problems, hand over and stop.
