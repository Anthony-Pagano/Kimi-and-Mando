# Step 2: Actions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow `docs/workflow.md` for branches, commits and review.

**Goal:** Mando's actions as plain functions that change the world state: asking to start one, checking it's possible, and the tick finishing it with its effects. All tested without AI.

**Architecture:**
- An action request (`{ action, minutes? }`) goes through `checkAction`, which returns `null` when the action is possible or a plain-English reason when it isn't. `startAction` uses that check, then records the activity.
- The tick applies the activity's boredom rate while it runs, and finishes it at its end time. Finishing applies the one-off effects and reports events.
- Costs are paid at the start (you pay at the counter); results arrive at the end.
- All numbers come from `DIALS.mandoActions`. Which room each action happens in lives in a small catalogue in `sim`.

**Tech Stack:** TypeScript, Vitest. Randomness is passed in as a function (`random: () => number`, like `Math.random`), so tests can fix the outcome.

**Spec:** `docs/design/roadmap.md` (step 2), `docs/design/needs-and-actions.md` ("Needs", "How effects combine", "Mando: big actions", "Mando: small actions"), `docs/design/economy-and-luck.md` ("Content payouts", "Belief"), `docs/design/premise-and-world.md`.

## Global Constraints

- Every number comes from `DIALS`. Pure functions: a new state out, the input untouched.
- Big and small actions can't be interrupted: while Mando has an activity, every request is rejected.
- Impossible requests are rejected with a reason, never quietly fixed (`packages/agents/CLAUDE.md`).
- Sleep length is Mando's choice, 360 to 540 minutes (decisions.md). Any action with a range of lengths needs `minutes`, and it must be a multiple of `DIALS.time.tickMinutes`.
- Mando's step 2 actions: everything in the two Mando tables except "Talk to Kimi" and "Search for a missing item", which arrive with Kimi in step 4.
- Out of scope: Kimi, hiding items, prepped meals (always 0 until step 4), rent collection, luck, need-threshold events, prompts and AI.

## Review Focus

1. **Asking for an action while one is running:** it must be rejected, including on the exact tick it finishes. Once that tick has finished it, he's free. Tested in Task 4.
2. **Lengths that aren't whole ticks, or are outside the range:** sleep for 7 minutes, or gaming for 600 minutes, is rejected. Tested in Task 3.
3. **Spending money or food he doesn't have:** takeout with 10 coins, or eating from an empty fridge, is rejected, and coins never go below 0. Tested in Task 3.
4. **Grocery run with a nearly full fridge:** it fills to 12 meals, never more. Tested in Task 5.
5. **Waking up:** after sleep, boredom is reset to 45 and `wokeAt` is set. After a nap, neither happens. Tested in Task 5.

## File structure

| File | Responsibility |
| --- | --- |
| `packages/shared/src/world.ts` | Adds action names, `ActionRequest`, `Activity`, `WorldEvent`, belief, content stats; removes `asleep` (now worked out from the activity) |
| `packages/sim/src/world/status.ts` | `isAsleep(world)` |
| `packages/sim/src/needs/apply-need-rates.ts` | Optional boredom rate that replaces the idle rate |
| `packages/sim/src/actions/catalogue.ts` | Where each action happens; reading an action's effect numbers from the dials |
| `packages/sim/src/actions/check-action.ts` | `checkAction`: is this request possible right now? |
| `packages/sim/src/actions/start-action.ts` | `startAction`: check, pay costs, move Mando, record the activity |
| `packages/sim/src/actions/finish-action.ts` | `finishAction`: apply the results when the activity ends |
| `packages/sim/src/content/roll-payout.ts` | `rollPayout` and `randomInt` |
| `packages/sim/src/world/tick.ts` | Uses the activity's rates; finishes activities; returns events |
| `packages/sim/src/demo/print-day.ts` | A scripted day of actions, printed as a log |

---

### Task 1: World state for actions

**Files:** Modify `packages/shared/src/world.ts`, `packages/sim/src/world/create-world.ts`, `packages/sim/src/world/tick.ts`, and the existing tests. Create `packages/sim/src/world/status.ts` and `status.test.ts`. Modify `packages/sim/src/demo/print-day.ts` so it still compiles (it gets rewritten in Task 7).

**Interfaces (Produces):**
```ts
export type MandoActionName =
  | "workShift" | "lateNightGrind" | "filmContent" | "gamingMarathon" | "sleep" | "deepClean" | "groceryRun"
  | "eatFromFridge" | "cookMeal" | "orderTakeout" | "shower" | "scrollPhone" | "watchTv" | "nap"
  | "postContent" | "checkFollowerStats" | "doDishes";
export interface ActionRequest { readonly action: MandoActionName; readonly minutes?: number }
export interface Activity { readonly action: MandoActionName; readonly startedAt: EpochMs; readonly endsAt: EpochMs }
export type ContentOutcome = "flop" | "decent" | "viral";
export type WorldEvent =
  | { readonly type: "actionStarted"; readonly at: EpochMs; readonly action: MandoActionName; readonly minutes: number }
  | { readonly type: "actionFinished"; readonly at: EpochMs; readonly action: MandoActionName }
  | { readonly type: "contentPosted"; readonly at: EpochMs; readonly outcome: ContentOutcome; readonly coins: number; readonly followers: number };
// MandoState: { location, activity: Activity | null, wokeAt: EpochMs | null, needs, belief: number }  (asleep removed)
// WorldState adds: content: { unpostedVideos: number; followers: number; followersAtLastCheck: number }
export function isAsleep(world: WorldState): boolean; // activity's dial entry has asleep: true
```
`createWorld` sets `activity: null`, `wokeAt: null`, `belief: DIALS.start.belief`, `followers` and `followersAtLastCheck` to `DIALS.start.followers`, and `unpostedVideos: 0`. `tick` uses `isAsleep(world)` where it used `mando.asleep`.

- [x] **Step 1:** Update `create-world.test.ts` for the new fields. Write `status.test.ts`:
  - `isAsleep` is false when idle.
  - It's true when the activity is sleep or a nap.
  - It's false when the activity is a shift.
  
  Build the activities by hand in the test.
- [x] **Step 2:** Run `npx vitest run packages/sim`. Expected: FAIL (new fields, missing `status.ts`).
- [x] **Step 3:** Make the type changes, `createWorld`, `isAsleep`, and the tick change. In tick tests that set `asleep: true`, use a hand-built sleep activity instead.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Add action and activity types to the world state`.

### Task 2: An action's own boredom rate

**Files:** Modify `packages/sim/src/needs/apply-need-rates.ts` and its test.

**Interfaces (Produces):** `applyNeedRates(needs: Needs, asleep: boolean, minutes: number, boredomPerHour?: number): Needs`. When `boredomPerHour` is given, it replaces the idle rate (awake) or the hold (asleep).

- [x] **Step 1:** Tests:
  - A 4-hour shift rate (`boredomPerHour: 15`) takes boredom 45 to 100, clamped; the design's "adds 60" from 40 gives 100.
  - 3 hours of gaming (`-25`) takes boredom 90 to 15, the design's "back to about 15".
  - `0` holds boredom steady while awake.
  - With no rate given, the step 1 behaviour is unchanged (the existing tests cover this).
- [x] **Step 2:** Run `npx vitest run packages/sim/src/needs`. Expected: FAIL.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run the same command. Expected: PASS.
- [x] **Step 5:** Commit: `Let an action set its own boredom rate`.

### Task 3: Action catalogue and checking a request

**Files:** Create `packages/sim/src/actions/catalogue.ts`, `check-action.ts` and `check-action.test.ts`.

**Interfaces (Produces):**
```ts
// catalogue.ts
export type Place = readonly MandoLocation[] | "anywhere";   // first room is where he goes if he isn't already in one
export const ACTION_PLACES: Readonly<Record<MandoActionName, Place>>;
export type EffectKey = "hunger" | "energy" | "cleanliness" | "boredom" | "mess" | "coins" | "fridgeMeals";
export function effect(action: MandoActionName, key: EffectKey): number;  // 0 when the dial entry has none
export function boredomRate(action: MandoActionName): number | undefined;
export function lengthRange(action: MandoActionName): Range;               // fixed length -> { min: m, max: m }
// check-action.ts
export function checkAction(world: WorldState, request: ActionRequest): string | null;  // null = possible
export function actionMinutes(request: ActionRequest): number;               // the request's minutes, or the fixed length
```

Places:
- **Away:** shift, grocery run.
- **Bedroom:** grind, sleep.
- **Bedroom or living area:** film, nap.
- **Living area:** gaming, TV, deep clean.
- **Kitchen:** eat, cook, dishes.
- **Bathroom:** shower.
- **Anywhere:** takeout, scroll, post, stats.

Reasons for rejection, in this order:
1. Already busy.
2. Length missing for a range action.
3. Length given for a fixed action and different from its fixed length.
4. Length outside the range.
5. Length not a whole number of ticks.
6. Not enough coins for a negative `coins` effect.
7. Empty fridge for a negative `fridgeMeals` effect.
8. Gaming when the controller isn't in the living area.
9. Scrolling or checking stats when the phone isn't `"withMando"`.
10. Posting with no unposted video.

- [x] **Step 1:** Tests, each asserting `null` or a non-null reason string:
  - A shift from a fresh world is possible.
  - Anything while an activity is set is rejected.
  - Sleep with no minutes is rejected; sleep 480 is possible; sleep 300, 600 and 482 are rejected.
  - A shift with `minutes: 240` is possible; with `minutes: 60` it's rejected.
  - Takeout with 10 coins is rejected; with 15 it's possible.
  - Eating or cooking with 0 meals is rejected.
  - Gaming with the controller `"hidden"` is rejected.
  - Scrolling with the phone `"hidden"` is rejected.
  - Posting with 0 unposted videos is rejected; with 1 it's possible.
  - `effect("workShift", "coins")` is 30, `effect("shower", "coins")` is 0, `lengthRange("gamingMarathon")` is `{ min: 180, max: 300 }`.
- [x] **Step 2:** Run `npx vitest run packages/sim/src/actions`. Expected: FAIL.
- [x] **Step 3:** Implement. `effect` reads the dial entry through a `Partial<Record<EffectKey, number>>` view, with a comment explaining why: entries have different keys.
- [x] **Step 4:** Run the same command. Expected: PASS.
- [x] **Step 5:** Commit: `Add the action catalogue and request checks`.

### Task 4: Starting an action

**Files:** Create `packages/sim/src/actions/start-action.ts` and its test.

**Interfaces (Produces):**
```ts
export type StartResult =
  | { readonly ok: true; readonly world: WorldState; readonly event: WorldEvent }
  | { readonly ok: false; readonly reason: string };
export function startAction(world: WorldState, request: ActionRequest): StartResult;
```
If `checkAction` gives a reason, return it. Otherwise:
- Set `activity` (`endsAt = time + minutes`).
- Move Mando: `"away"` for away actions. If his place is a room list, stay if he's already in one, otherwise go to the first. For `"anywhere"`, stay.
- Pay negative `coins` and `fridgeMeals` effects now.
- Return an `actionStarted` event.

- [x] **Step 1:** Tests:
  - A shift sets the activity (ends 4 hours later) and location `"away"`, and leaves coins unchanged (pay comes at the end).
  - Takeout takes 15 coins at the start.
  - Eating takes 1 meal at the start and moves him to the kitchen.
  - Filming from the living area stays there; filming from the bathroom goes to the bedroom.
  - A rejected request returns `ok: false` with the reason, and the world is not returned.
  - The input world is unchanged.
- [x] **Step 2:** Run `npx vitest run packages/sim/src/actions/start-action.test.ts`. Expected: FAIL.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run the same command. Expected: PASS.
- [x] **Step 5:** Commit: `Add starting an action`.

### Task 5: Finishing actions in the tick

**Files:** Create `packages/sim/src/actions/finish-action.ts` and its test. Modify `packages/sim/src/world/tick.ts` and its test, and `packages/sim/src/index.ts`.

**Interfaces:**
- Consumes: `effect`, `boredomRate` (Task 3), `applyNeedRates` with a rate (Task 2), `rollPayout` (Task 6; until then `postContent` throws "not yet").
- Produces:
```ts
export interface StepResult { readonly world: WorldState; readonly events: readonly WorldEvent[] }
export function finishAction(world: WorldState, random: () => number): StepResult;  // world.mando.activity must be set
export function tick(world: WorldState, random?: () => number): StepResult;        // random defaults to Math.random
export function runTicks(world: WorldState, count: number, random?: () => number): StepResult;  // events from every tick, in order
```

`tick`:
1. Apply needs for one tick, using `isAsleep` and the activity's `boredomRate`.
2. Apply mess as in step 1.
3. Move the clock.
4. If `activity.endsAt <= time`, call `finishAction`.

`finishAction` applies, then clears `activity` and adds an `actionFinished` event:
- Positive `coins`, all of hunger, energy, cleanliness, boredom and mess, and positive `fridgeMeals` (capped at `DIALS.apartment.fridge.capacityMeals`). Everything is clamped.
- Shower: sets cleanliness to `showerResetsTo`.
- Sleep: sets boredom to `onWakingResetsTo` and `wokeAt` to the current time.
- Film: `unpostedVideos + 1`.
- Stats: `followersAtLastCheck = followers`.
- Away actions: he arrives home in the living area.

- [x] **Step 1:** Tests, using `startAction` then `runTicks` across the activity's length:
  - A shift pays +30 at the end, costs 30 energy on top of the awake rate, raises boredom 15 an hour, and brings him home to the living area. Check with `toBeCloseTo` against the dials.
  - No `actionFinished` event comes before `endsAt`; exactly one comes at `endsAt`.
  - On the tick a shift finishes, `checkAction` for anything else returns `null` (he's free).
  - A grocery run with 10 meals ends with 12.
  - A shower sets cleanliness to 100.
  - Sleep 480 ends with boredom 45 and `wokeAt` equal to the end time. Energy is +80 minus nothing, clamped.
  - A nap leaves `wokeAt` null and boredom unchanged.
  - Filming adds 1 unposted video. Checking stats copies `followers`.
  - The design's day: starting at energy 100, a shift and then filming leaves energy within 31 ± 1 after 16 awake hours. (Run the shift, filming and idle ticks to make up 16 hours.)
- [x] **Step 2:** Run `npx vitest run packages/sim`. Expected: FAIL.
- [x] **Step 3:** Implement. Update step 1's tick tests for the `StepResult` shape.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Finish actions in the tick and apply their effects`.

### Task 6: Posting content

**Files:** Create `packages/sim/src/content/roll-payout.ts` and its test. Modify `finish-action.ts` and its test.

**Interfaces (Produces):**
```ts
export function randomInt(random: () => number, range: Range): number;  // whole number, min..max inclusive
export interface Payout { readonly outcome: ContentOutcome; readonly coins: number; readonly followers: number }
export function rollPayout(random: () => number, withKimiIdea: boolean): Payout;
```
The first `random()` call picks the outcome by adding up the chances in order: flop, decent, viral. Use `chanceWithKimiIdea` when the flag is set. The second call sets coins, the third followers.

Finishing `postContent`: `unpostedVideos - 1`, add coins and followers, change belief by `DIALS.belief.change.decentPost` or `viralPost` (flops change nothing), clamp belief, and add a `contentPosted` event. `withKimiIdea` is always false until step 4.

- [x] **Step 1:** Tests, with a fixed sequence of random numbers (`seq(...values)` helper):
  - `0.69` gives flop and `0.70` gives decent.
  - `0.95` gives viral; with Kimi's idea, `0.92` gives viral but without it gives decent.
  - Random values of `0` give the range minimums, and `0.9999` gives the maximums.
  - `randomInt` stays within range across 1000 `Math.random` draws.
  - Finishing a post with `seq(0.99, 0.5, 0.5)` gives a viral event, +50 coins, +350 followers, +20 belief, and 0 unposted videos.
- [x] **Step 2:** Run `npx vitest run packages/sim/src/content packages/sim/src/actions`. Expected: FAIL.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Add posting content with random payouts`.

### Task 7: Demo, a scripted day

**Files:** Rewrite `packages/sim/src/demo/print-day.ts`.

The demo stands in for the AI with a fixed script of requests, each with a Sydney start time ("07:00"). Each tick, if Mando is idle and the next request's time has come, call `startAction`. Print each event as a log line: time, what happened, and the four needs, coins and mess after it. Print rejected requests with their reason. The script runs Wednesday 07:00 to Thursday 07:00 and uses `Math.random`:
- 07:00 scroll 30, 07:30 shower, 07:45 eat, 08:00 shift
- 12:00 cook, 12:30 TV 60, 13:30 film, 15:30 post, 15:35 gaming 180
- 18:40 cook, 19:10 dishes, 19:30 grocery run
- 20:30 eat, 20:45 TV 60, 21:45 stats, 23:00 sleep 480

- [x] **Step 1:** Write the script.
- [x] **Step 2:** Run `npm run day`. Expected:
  - About 32 log lines and no rejections.
  - Coins go up 30 after the shift and down 8 for groceries.
  - Boredom is reset to 45 on Thursday at 07:00.
  - Nothing goes outside 0 to 100.
- [x] **Step 3:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 4:** Commit: `Demo a scripted day of actions`.

### Finish

- [x] Update `docs/progress.md` and `docs/decisions.md` (costs at the start and results at the end; rooms per action; randomness passed in; arriving home in the living area).
- [x] Run `npm test` and `npm run typecheck` and show their output.
- [x] Final review, then commit: `Update progress for step 2`.
- [x] Stop for the author's review.
