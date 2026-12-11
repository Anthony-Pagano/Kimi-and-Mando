# Progress

## Current step

**Step 1: World state.** Built on branch `step-1-world-state` (plan: `plans/2026-12-11-step-1-world-state.md`). Waiting for the author's review and merge into `main`.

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

## Next

1. ~~**World state:** time, needs, money, apartment mess, fridge contents and item locations. Clock ticking and needs changing with no AI.~~ Done.
2. **Actions:** a few of Mando's actions as plain functions that change the world state, tested without AI.
3. **One agent:** Mando alone, returning thought, speech and action.
4. **Add Kimi:** her actions, her points, and speech passed between them with thoughts kept private.
5. **Fast-forward:** run a whole simulated day in a few minutes and read the log.

## Setup questions: answered (2026-12-11)

The 21 questions from setup are settled. The author answered rent: it's taken automatically, and money left over goes to wants, things for the apartment like a gaming chair (designed later). The author asked Claude to set every other number for balance. All are in `dials.ts`, the design files and `decisions.md`. They're starting values to tune in fast-forward.

## Still open, for later steps

- **Evictions:** what resets (coins, fridge, mess, hidden items), and whether there's a food floor (already in `open-questions.md`).
- **Wants:** the list of things Mando can buy, their costs and effects (in `open-questions.md`).
- **Sleep length:** does the AI choose 6 to 9 hours, or does the simulation wake him when energy is full? Needed in step 2.

## Notes from the last session

- Step 1 was reviewed by a fresh reviewer. Two findings fixed: tests now run on a non-Sydney time zone, and the weekday no longer depends on how Intl spells day names.
- Small clean-ups the review found, left for later (none affect behaviour):
  - September labels read "Sept", one character wider, so demo columns shift in September.
  - The week-of-ticks test keeps Mando awake throughout and only checks the end state; it could alternate sleep and check every tick.
  - Milliseconds-per-minute/hour constants are spelled three ways across files; one shared `util/time-units.ts` would be clearer.
  - The demo loop sets `asleep` twice; a small helper would read better.
  - A test that sweeps every 5 minutes across the 2027 daylight-saving weeks would cover more edge cases cheaply.
- Before step 2: decide how sleep length works (see "Still open").
