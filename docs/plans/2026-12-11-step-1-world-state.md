# Step 1: World State Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow `docs/workflow.md` for branches, commits and review.

**Goal:** A world state for the apartment, with a clock that ticks in 5-minute steps and needs and mess that change over time, all with no AI.

**Architecture:** `packages/shared` holds the world-state types. `packages/sim` holds pure functions: each takes a state and returns a new one, never changing its input. One `tick` function moves the world forward; real time and fast-forward will both call it later (only the waiting between ticks differs). Every number comes from `packages/sim/src/config/dials.ts`.

**Tech Stack:** TypeScript (strict), Vitest, Node 22 `Intl` for Sydney time, tsx to run the demo script.

**Spec:** `docs/design/roadmap.md` (step 1), `docs/design/premise-and-world.md`, `docs/design/needs-and-actions.md` ("Needs", "How effects combine").

## Global Constraints

- No numbers in logic: every tunable value is read from `DIALS` (`packages/sim/src/config/dials.ts`).
- Functions are pure: they return a new state and never change their input.
- Time is stored as `EpochMs` (milliseconds since 1970, UTC). Sydney local time is worked out with `Intl` and `timeZone: DIALS.time.timeZone`, never the computer's own time zone.
- Needs and mess are clamped to their dial `min`/`max` (0 to 100). Values are kept as decimals; round only when printing.
- Thresholds are strict (`< hungryBelow`, `> restlessAbove`), but no thresholds are used in this step.
- Out of scope (later steps): actions, waking and the boredom reset, rent collection, luck, belief, followers, fortune, Kimi, AI, and the real-time runner.
- Commits: the author is the only author. No co-author lines, no mention of Claude or AI (see `docs/workflow.md`).

## Review Focus

1. **Daylight saving:** the next rent deadline must be Monday 00:00 Sydney time on both sides of the April and October changes, not 23:00 or 01:00. Tests are in Task 2.
2. **Computer's time zone:** results must be the same on a machine set to another time zone. Task 2 runs the clock tests with `TZ=America/New_York`.
3. **Drift over long runs:** a week of ticks (2016) must keep every need within 0 to 100 and not produce `NaN`. Test is in Task 4.
4. **Accidental changes to the input state:** `tick` must leave the old state untouched (the viewer and logs will keep old states). Test is in Task 4.
5. **Exactly on the deadline:** at Monday 00:00 itself, the next deadline is the following Monday, so rent can't be due twice at the same moment. Test is in Task 2.

## File structure

| File | Responsibility |
| --- | --- |
| `packages/shared/src/world.ts` | World-state types: rooms, locations, needs, items, fridge, `WorldState` |
| `packages/shared/src/index.ts` | Re-exports the types (replaces the setup placeholder) |
| `packages/sim/src/clock/sydney-time.ts` | Read Sydney local time from `EpochMs`; find the next rent deadline |
| `packages/sim/src/util/clamp.ts` | `clamp(value, min, max)` |
| `packages/sim/src/needs/apply-need-rates.ts` | Change needs over a span of minutes, awake or asleep |
| `packages/sim/src/world/create-world.ts` | A new game's world state from `DIALS.start` |
| `packages/sim/src/world/tick.ts` | Move the world forward one tick, or many |
| `packages/sim/src/demo/print-day.ts` | Prints a simulated day, hour by hour, for the author to read |
| `packages/sim/src/index.ts` | Re-exports the sim functions (replaces the setup placeholder) |

---

### Task 1: World-state types

**Files:**
- Create: `packages/shared/src/world.ts`
- Modify: `packages/shared/src/index.ts` (replace the placeholder with `export * from "./world";`)
- Delete: `packages/shared/src/index.test.ts` (setup placeholder; shared holds only types, so it has no tests)
- Modify: `packages/shared/package.json` test script to `vitest run --passWithNoTests`

**Interfaces:**
- Produces:
  ```ts
  export type EpochMs = number;
  export type Room = "livingArea" | "bedroom" | "bathroom" | "kitchen";
  export type MandoLocation = Room | "away";
  export type ItemLocation = Room | "withMando" | "hidden";
  export type ItemName = "controller" | "phone";
  export interface Needs { hunger: number; cleanliness: number; energy: number; boredom: number }
  export interface WorldState {
    time: EpochMs;
    coins: number;
    mando: { location: MandoLocation; asleep: boolean; needs: Needs };
    apartment: { mess: number; fridge: { meals: number; preppedMeals: number } };
    items: Record<ItemName, ItemLocation>;
  }
  ```
  All fields `readonly`. Each type gets a one-line comment saying what it means.

- [x] **Step 1:** Write `world.ts` and update `index.ts` and `package.json` as above.
- [x] **Step 2:** Run `npm run typecheck`. Expected: exit 0.
- [x] **Step 3:** Run `npm test`. Expected: PASS (sim and agents setup tests still run).
- [x] **Step 4:** Commit: `Add world-state types`.

### Task 2: Sydney clock and rent deadline

**Files:**
- Create: `packages/sim/src/clock/sydney-time.ts`
- Test: `packages/sim/src/clock/sydney-time.test.ts`

**Interfaces:**
- Consumes: `EpochMs` from `@kimi-mando/shared`. Add `"@kimi-mando/shared": "*"` to `packages/sim/package.json` dependencies and run `npm install`.
- Produces:
  ```ts
  export interface SydneyTime { isoWeekday: number; hour: number; minute: number; label: string }
  export function toSydneyTime(time: EpochMs): SydneyTime;   // label like "Mon 21 Dec 00:00"
  export function nextRentDue(time: EpochMs): EpochMs;        // first rent deadline strictly after `time`
  ```

- [x] **Step 1: Write the failing tests**

```ts
const utc = (iso: string) => Date.parse(iso);

it("reads Sydney local time", () => {
  expect(toSydneyTime(utc("2026-12-15T23:00:00Z"))).toMatchObject({ isoWeekday: 3, hour: 10, minute: 0 });
});
it("finds the next Monday 00:00 in summer time (AEDT)", () => {
  expect(nextRentDue(utc("2026-12-15T23:00:00Z"))).toBe(utc("2026-12-20T13:00:00Z"));
});
it("finds Monday 00:00 across the April change to standard time", () => {
  expect(nextRentDue(utc("2027-04-02T23:00:00Z"))).toBe(utc("2027-04-04T14:00:00Z"));
});
it("finds Monday 00:00 across the October change to summer time", () => {
  expect(nextRentDue(utc("2027-10-01T23:00:00Z"))).toBe(utc("2027-10-03T13:00:00Z"));
});
it("at exactly the deadline, the next one is a week later", () => {
  expect(nextRentDue(utc("2026-12-20T13:00:00Z"))).toBe(utc("2026-12-27T13:00:00Z"));
});
it("a minute before the deadline, it's that same deadline", () => {
  expect(nextRentDue(utc("2026-12-20T12:59:00Z"))).toBe(utc("2026-12-20T13:00:00Z"));
});
```

- [x] **Step 2:** Run `npx vitest run packages/sim/src/clock`. Expected: FAIL (module not found).
- [x] **Step 3: Implement `toSydneyTime` and `nextRentDue`.** Read parts with `Intl.DateTimeFormat("en-AU", { timeZone: DIALS.time.timeZone, weekday, year, month, day, hour, minute, hourCycle: "h23" }).formatToParts`. For `nextRentDue`: from today's Sydney date, step forward day by day (at most 8) to the first date whose weekday is `DIALS.time.rentDue.isoWeekday`. Turn that local date at `rentDue.hour`:00 into `EpochMs`, using the steps below, and return the first result that is greater than `time`. To turn a Sydney local time into `EpochMs`:
  1. Guess `Date.UTC(y, m - 1, d, hour)`.
  2. Read the guess back as Sydney time and take the gap from what you wanted. That gap is the UTC offset.
  3. Subtract the offset from the guess.
  4. Repeat once in case the offset changed between the guess and the answer.

  Sydney never changes its clocks at midnight on Monday, so the result is never ambiguous.
- [x] **Step 4:** Run `npx vitest run packages/sim/src/clock`. Expected: PASS.
- [x] **Step 5:** Run `TZ=America/New_York npx vitest run packages/sim/src/clock`. Expected: PASS (Review Focus 2).
- [x] **Step 6:** Commit: `Add Sydney clock and rent deadline`.

### Task 3: Needs change over time

**Files:**
- Create: `packages/sim/src/util/clamp.ts`, `packages/sim/src/needs/apply-need-rates.ts`
- Test: `packages/sim/src/needs/apply-need-rates.test.ts`

**Interfaces:**
- Consumes: `Needs` from `@kimi-mando/shared`.
- Produces:
  ```ts
  export function clamp(value: number, min: number, max: number): number;
  export function applyNeedRates(needs: Needs, asleep: boolean, minutes: number): Needs;
  ```
  Awake: each need moves by its `perHourAwake` rate (boredom by `perHourIdle`). Asleep: `perHourAsleep` rates, and boredom doesn't change. Change = rate × minutes / 60, then clamp to `DIALS.needs.min`/`max`. (Step 2 will add action-specific boredom rates; leave a comment saying so.)

- [x] **Step 1: Write the failing tests.** The expected values are the worked examples in `needs-and-actions.md`:

```ts
const needs = (n: Partial<Needs>): Needs => ({ hunger: 50, cleanliness: 50, energy: 50, boredom: 50, ...n });

it("an awake hour: hunger -10, cleanliness -4, energy -1.5, boredom +12", () => {
  const r = applyNeedRates(needs({}), false, 60);
  expect(r.hunger).toBeCloseTo(40); expect(r.cleanliness).toBeCloseTo(46);
  expect(r.energy).toBeCloseTo(48.5); expect(r.boredom).toBeCloseTo(62);
});
it("8 hours asleep: hunger 58 -> 26, cleanliness 36 -> 28, boredom unchanged", () => {
  const r = applyNeedRates(needs({ hunger: 58, cleanliness: 36, boredom: 70 }), true, 480);
  expect(r.hunger).toBeCloseTo(26); expect(r.cleanliness).toBeCloseTo(28); expect(r.boredom).toBe(70);
});
it("sleep refills energy but stops at 100", () => {
  expect(applyNeedRates(needs({ energy: 30 }), true, 480).energy).toBe(100);
});
it("a showered morning (100) is about 36 by bedtime, 16 hours later", () => {
  expect(applyNeedRates(needs({ cleanliness: 100 }), false, 960).cleanliness).toBeCloseTo(36);
});
it("waking boredom 45 is restless (over 50) within 30 idle minutes", () => {
  expect(applyNeedRates(needs({ boredom: 45 }), false, 30).boredom).toBeGreaterThan(50);
});
it("needs never go below 0 or above 100", () => {
  const r = applyNeedRates(needs({ hunger: 5, boredom: 95 }), false, 60);
  expect(r.hunger).toBe(0); expect(r.boredom).toBe(100);
});
it("does not change the needs it was given", () => {
  const before = needs({}); applyNeedRates(before, false, 60);
  expect(before).toEqual(needs({}));
});
```

- [x] **Step 2:** Run `npx vitest run packages/sim/src/needs`. Expected: FAIL (module not found).
- [x] **Step 3:** Implement `clamp` and `applyNeedRates` as described in Interfaces.
- [x] **Step 4:** Run `npx vitest run packages/sim/src/needs`. Expected: PASS.
- [x] **Step 5:** Commit: `Add needs changing over time`.

### Task 4: World creation and the tick

**Files:**
- Create: `packages/sim/src/world/create-world.ts`, `packages/sim/src/world/tick.ts`
- Modify: `packages/sim/src/index.ts` (re-export `createWorld`, `tick`, `runTicks`, `toSydneyTime`, `nextRentDue`, `applyNeedRates`; remove the `PACKAGE_NAME` placeholder)
- Delete: `packages/sim/src/index.test.ts` (setup placeholder, replaced by real tests)
- Test: `packages/sim/src/world/create-world.test.ts`, `packages/sim/src/world/tick.test.ts`

**Interfaces:**
- Consumes: `applyNeedRates` and `clamp` (Task 3), `WorldState` and `EpochMs` (Task 1).
- Produces:
  ```ts
  export function createWorld(startTime: EpochMs): WorldState;
  export function tick(world: WorldState): WorldState;
  export function runTicks(world: WorldState, count: number): WorldState;
  ```
  `createWorld` takes coins, needs, mess and fridge meals from `DIALS.start`. Mando starts in the bedroom, awake. The controller is in the living area, the phone is with Mando, and there are 0 prepped meals.

  `tick` does three things:
  - Moves `time` forward by `DIALS.time.tickMinutes`.
  - Applies need rates for that many minutes.
  - If Mando is awake and not `"away"`, adds `DIALS.apartment.mess.perHourAwakeAtHome × minutes / 60` to mess, clamped to the mess min/max.

- [x] **Step 1: Write the failing tests**

```ts
const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney

// create-world.test.ts
it("starts from the dials", () => {
  const w = createWorld(START);
  expect(w.time).toBe(START);
  expect(w.coins).toBe(DIALS.start.coins);
  expect(w.mando).toEqual({ location: "bedroom", asleep: false, needs: {
    hunger: DIALS.start.hunger, cleanliness: DIALS.start.cleanliness,
    energy: DIALS.start.energy, boredom: DIALS.start.boredom } });
  expect(w.apartment).toEqual({ mess: DIALS.start.apartmentMess, fridge: { meals: DIALS.start.fridgeMeals, preppedMeals: 0 } });
  expect(w.items).toEqual({ controller: "livingArea", phone: "withMando" });
});

// tick.test.ts
it("moves the clock forward one tick", () => {
  expect(tick(createWorld(START)).time).toBe(START + DIALS.time.tickMinutes * 60_000);
});
it("12 ticks match one awake hour of needs", () => {
  const w = createWorld(START);
  const after = runTicks(w, 12);
  const expected = applyNeedRates(w.mando.needs, false, 60);
  for (const k of ["hunger", "cleanliness", "energy", "boredom"] as const)
    expect(after.mando.needs[k]).toBeCloseTo(expected[k]);
});
it("mess builds 0.5 an hour while awake at home", () => {
  expect(runTicks(createWorld(START), 12).apartment.mess).toBeCloseTo(DIALS.start.apartmentMess + 0.5);
});
it("mess doesn't build while Mando is away or asleep", () => {
  const w = createWorld(START);
  const away = { ...w, mando: { ...w.mando, location: "away" as const } };
  const asleep = { ...w, mando: { ...w.mando, asleep: true } };
  expect(runTicks(away, 12).apartment.mess).toBe(DIALS.start.apartmentMess);
  expect(runTicks(asleep, 12).apartment.mess).toBe(DIALS.start.apartmentMess);
});
it("doesn't change the world it was given", () => {
  const w = createWorld(START); const copy = structuredClone(w);
  tick(w); expect(w).toEqual(copy);
});
it("a week of ticks keeps every need between 0 and 100", () => {
  const ticksPerWeek = (7 * 24 * 60) / DIALS.time.tickMinutes;
  const { needs } = runTicks(createWorld(START), ticksPerWeek).mando;
  for (const v of Object.values(needs)) { expect(Number.isNaN(v)).toBe(false); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
});
```

- [x] **Step 2:** Run `npx vitest run packages/sim/src/world`. Expected: FAIL (module not found).
- [x] **Step 3:** Implement `createWorld`, `tick` and `runTicks` (`runTicks` calls `tick` `count` times), and update `index.ts`.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: all PASS, exit 0.
- [x] **Step 5:** Commit: `Add world creation and the clock tick`.

### Task 5: Demo, a printed day

**Files:**
- Create: `packages/sim/src/demo/print-day.ts`
- Modify: root `package.json`: add `tsx` to devDependencies and the script `"day": "tsx packages/sim/src/demo/print-day.ts"`

**Interfaces:**
- Consumes: `createWorld`, `tick`, `toSydneyTime`, `nextRentDue` (Tasks 2 and 4).

- [x] **Step 1:** Write the script:
  - Start at Wednesday 07:00 Sydney time and run 24 game hours.
  - Print one line per game hour: Sydney time label, the four needs rounded to whole numbers, mess to one decimal place, and hours until rent.
  - Put Mando to sleep from 23:00 to 07:00 by setting `asleep` directly. Use named constants `DEMO_BEDTIME_HOUR` and `DEMO_WAKE_HOUR`, with a comment saying this is a demo stand-in until the sleep action arrives in step 2, not simulation logic.
- [x] **Step 2:** Run `npm run day`. Expected: 24 lines. Hunger falls 10 an hour while awake and 4 while asleep, stopping at 0. Energy rises overnight. Nothing goes outside 0 to 100.
- [x] **Step 3:** Run `npm test` and `npm run typecheck`. Expected: PASS, exit 0.
- [x] **Step 4:** Commit: `Add a demo that prints a simulated day`.

### Finish

- [x] Update `docs/progress.md` (step 1 done, notes) and `docs/decisions.md`, plus `tech-stack.md` for the tsx choice.
- [x] Run `npm test` and `npm run typecheck` and show their output.
- [x] Commit: `Update progress for step 1`.
- [x] Stop for the author's review (see `docs/workflow.md`).
