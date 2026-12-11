# Progress

## Current step

**Step 1: World state.** On branch `step-1-world-state`. Plan written (`plans/2026-12-11-step-1-world-state.md`), waiting for the author's review before building.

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

## Next

1. **World state:** time, needs, money, apartment mess, fridge contents and item locations. Clock ticking and needs changing with no AI.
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

- `CLAUDE.md` says "don't create packages before the current step needs them", but `agents` was created now because the setup request asked for it. It holds only a setup test.
- Nothing is committed yet; all files are untracked, waiting for review.
