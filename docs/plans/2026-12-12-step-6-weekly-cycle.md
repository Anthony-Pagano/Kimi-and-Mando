# Step 6: Weekly Cycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow `docs/workflow.md` and `docs/plans/autonomous-run.md`.

**Goal:** the week has consequences.
- At 12am Monday rent is taken, or the harsh eviction happens.
- Fortune, belief and Kimi's points move with the result.
- Weekly luck brings small windfalls, rare spikes and drought costs.
- A broke Mando always has instant noodles.

**Architecture:** all of it lives in `packages/sim`, as pure functions called from `tick`. `packages/agents` describes the new events to each agent, and `npm run live` reports them.

**Spec:**
- `docs/design/economy-and-luck.md` ("When rent is paid", "When rent is missed", "Luck", "Belief", "Kimi's points and the recovery rule");
- `docs/design/needs-and-actions.md`;
- the rows in `docs/decisions.md` on harsh evictions and the food floor.

## Global Constraints

- Every number goes in `DIALS`.
- Total positive luck in a week stays below the rent, and a test checks this (`packages/sim/CLAUDE.md`).
- Mando never sees the words luck, fortune or points; the privacy test checks this.
- Kimi's points, persuadability and the luck cap follow fortune, and never jump after one eviction.
- The tests make no AI calls.

## Rulings (provisional: made while the author was away)

1. **What happens at 12am Monday, in this order:**
   1. rent is paid, or he's evicted;
   2. fortune moves (0.9 × old + 0.1 × the week's result);
   3. Kimi's points reset from the new fortune;
   4. the new week's luck is rolled.

   Fortune has to move before the points reset, so that her budget follows the result.
2. **The scoreboard is `world.record`: `{ weeksSurvived, evictions }`.** Both agents see it as a line in their perception. Memories carry over, so it's shared history.
3. **Moving out waits until he's free.** The eviction sets `mando.movingOutPending`. The forced `movingOut` big action starts on the first tick he's idle. At midnight he's usually asleep, so it takes his Monday morning, as the design intends. He can't choose it, and while it's pending he can't start anything else.
4. **Kimi's help in place is lost in the move:** the note, the plan, the camera set-up, the idea and the laid-out clothes. Prepped meals go with the fridge. It's a new apartment.
5. **Wants are left behind:** this does nothing yet, because wants aren't designed (open question).
6. **Luck events happen in waking hours.** Each Sydney day's roll happens at midnight. An event that comes up is scheduled at a random 5-minute mark between 08:00 and 22:00 that day, so he's usually awake to notice it. A spike week's spike event is scheduled at a random waking time in its first 6 days.
7. **The first, partial week is a typical week.** A new world has no luck roll until its first midnight.
8. **Positive luck stops at the cap.** An event worth more than what's left under the cap pays only what's left, and one with nothing left doesn't happen.
9. **Drought costs take what he has.** Coins never go below 0, and a cost with nothing to take doesn't happen.
10. **The dice:** `tick(world, random, dice?)` takes an optional `{ find, luck }`. Luck gets its own seeded stream, like finding.
11. **Instant noodles (`eatInstantNoodles`):** in the kitchen, offered only when the fridge is empty and he has fewer coins than a grocery run costs.

## Tasks

### Task 1: Rent day: paid or evicted, fortune, belief, points, scoreboard
- [ ] Tests (sim):
  - **With ≥ 100 coins:**
    - −100 coins, belief +5, `weeksSurvived` +1;
    - fortune becomes 0.9 × f + 0.1;
    - points = weeklyPoints(new fortune);
    - a `rentPaid` event with the coins left.
  - **With < 100 coins:**
    - coins 0, fridge 0/0, followers −20% (rounded down), mess back to the start, hidden items back in place, Kimi's help cleared;
    - belief −30 (not below 0), `evictions` +1, fortune 0.9 × f, `movingOutPending`;
    - an `evicted` event with the coins taken.
  - **One eviction from fortune 0.6** gives 48 points (the doc's example).
  - **`movingOut` starts on the first idle tick:**
    - it lasts 4 h; energy −30 and cleanliness −20 at the end; boredom +15/h;
    - while pending he can't start anything (checkAction: "You're moving out first.").
  - **ruleBreaks:** `movingOutPending` while idle and not yet moving is not a break; only `movingOut` running while pending is.
- [ ] Implement: `world/rent-day.ts`; the shared types (record, movingOutPending, events, `movingOut` in `MANDO_ACTIONS`, not choosable); the dials (`mandoActions.movingOut` taken from the eviction dials).
- [ ] Commit "Take the rent at midnight Monday, or evict".

### Task 2: Instant noodles
- [ ] Tests:
  - offered only when the fridge is empty and he has fewer coins than a grocery run costs;
  - free, 10 minutes, +20 hunger, in the kitchen;
  - not offered when there's a meal, or when he can afford groceries.
- [ ] Commit "Add instant noodles for when he's broke".

### Task 3: Weekly luck
- [ ] Tests:
  - **The week roll:**
    - from the luck dice, < 0.2 is a spike week, < 0.35 a drought week, otherwise typical;
    - a spike week schedules one spike event.
  - **Daily rolls at Sydney midnight:**
    - typical and spike weeks: a 20% small event;
    - drought weeks: a 15% cost and no positive events;
    - each event is scheduled between 08:00 and 22:00.
  - **Events:**
    - each happens at its scheduled tick;
    - coins come from the event's range;
    - belief changes by +3 small, +15 spike, −5 drought;
    - a `luckEvent` event names the event.
  - **The cap:** positive luck stops at floor(30 + 50 × fortune). An event above what's left pays only the remainder.
  - **Over 200 seeded weeks**, total positive luck stays below the rent every week.
  - **Drought costs** never take coins below 0.
- [ ] Implement `luck/weekly-luck.ts`, `world.luck` and the dice parameter.
- [ ] Commit "Roll each week's luck".

### Task 4: The agents see the week
- [ ] Tests (agents):
  - **Mando's memory and perception:**
    - rent taken ("rent came out: 100 coins, you have N left");
    - evicted ("you were evicted: …");
    - the moving-out activity;
    - each luck event in his own words, never "luck".
  - **Kimi's view:** the same, in the third person.
  - **The scoreboard line** in both views.
  - **The privacy test** still passes, with luck events in the run.
  - **runBoth** passes a `luck` dice stream.
  - **A 3-week scripted run with no AI** (fake clients: he works when told, Kimi waits and talks) breaks no rules and has 3 rent days.
- [ ] `npm run live`:
  - takes the luck stream from the seed;
  - the summary adds rent days, survived or evicted, and the luck events.
- [ ] Commit "Show the weekly cycle to both agents and in the log".

### Task 5: Live check, docs, review
- [ ] A live 2-week run: read the rent day, and the eviction if there is one.
- [ ] Update `progress.md`, `decisions.md` (the rulings, marked provisional) and the design docs.
- [ ] Fresh review, fix Important findings, merge if it says go.
