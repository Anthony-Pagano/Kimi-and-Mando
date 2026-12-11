# Progress

## Current step

**Step 2: Actions.** Built on branch `step-2-actions` (plan: `plans/2026-12-11-step-2-actions.md`). Waiting for the author's review and merge into `main`.

## Done

- Design complete for the text prototype (see `design/`).
- Docs and repo structure set up.
- Repo setup for step 1 (2026-12-11):
  - npm workspaces monorepo with `packages/shared`, `packages/sim`, `packages/agents`.
  - Strict TypeScript (`tsconfig.base.json`), Vitest, and root scripts: `npm test` and `npm run typecheck` both pass.
  - One setup test per package.
  - `packages/sim/src/config/dials.ts` holds every number from the design docs, not used yet.
  - `.gitignore` and `README.md`.
  - Balance numbers decided and recorded; `dials.test.ts` checks the dials agree with each other (payout chances add to 1, luck cap below rent, durations fit the 5-minute tick).
- Step 1, world state (2026-12-11):
  - World-state types in `packages/shared/src/world.ts`.
  - Sydney clock and next rent deadline (`packages/sim/src/clock/`), correct across daylight saving and on any computer time zone.
  - Needs changing awake or asleep (`packages/sim/src/needs/`), tested against the design's worked examples.
  - `createWorld` and the 5-minute `tick` (`packages/sim/src/world/`); mess builds while Mando is awake at home.
  - `npm run day` prints a simulated day hour by hour.
- Step 2, actions (2026-12-11):
  - All of Mando's actions except talking to Kimi and searching for items: requests are checked (`checkAction`), started (`startAction`) and finished by the tick (`finishAction`).
  - Costs are paid when an action starts; results arrive when it finishes. Actions can't be interrupted.
  - Posting rolls a random payout (flop, decent or viral) and moves belief.
  - `npm run day` now plays a scripted day of actions as a log.

## Next

1. ~~**World state:** time, needs, money, apartment mess, fridge contents and item locations. Clock ticking and needs changing with no AI.~~ Done.
2. ~~**Actions:** a few of Mando's actions as plain functions that change the world state, tested without AI.~~ Done.
3. **One agent:** Mando alone, returning thought, speech and action.
4. **Add Kimi:** her actions, her points, and speech passed between them with thoughts kept private.
5. **Fast-forward:** run a whole simulated day in a few minutes and read the log.

## Setup questions: answered (2026-12-11)

The 21 questions from setup are settled. The author answered rent: it's taken automatically, and money left over goes to wants, things for the apartment like a gaming chair (designed later). The author asked Claude to set every other number for balance. All are in `dials.ts`, the design files and `decisions.md`. They're starting values to tune in fast-forward.

## Still open, for later steps

- **Evictions:** what resets (coins, fridge, mess, hidden items), and whether there's a food floor (already in `open-questions.md`).
- **Wants:** the list of things Mando can buy, their costs and effects (in `open-questions.md`).

## Notes from the last session

- Step 2 was reviewed by a fresh reviewer: no critical problems. One fix made: the sleep and nap tests couldn't catch energy bugs because the 100 cap hid them.
- **Carry into step 3** (the AI starts sending requests):
  - Validate every AI request before it reaches `checkAction`: unknown action names, `talkToKimi` (not built yet), and `minutes` that aren't whole numbers (strings, NaN) must be rejected with a reason, not crash.
  - Checking follower stats needs an event saying how many followers he gained since the last check, so his prompt can say whether it felt flat or like a surge.
- Small clean-ups left for later (no behaviour change):
  - NaN minutes get the "multiple of 5 minutes" reason instead of an accurate one.
  - A typo in an action's dial key (like `boredomPerHr`) would be silently ignored; `satisfies` in dials.ts would catch it.
  - Milliseconds-per-minute/hour constants are now spelled in five places; one shared `util/time-units.ts` would be clearer.
  - From step 1: "Sept" label width, the week-of-ticks test never sleeps, and a daylight-saving sweep test.
