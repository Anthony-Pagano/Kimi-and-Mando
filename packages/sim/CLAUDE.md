# Simulation package

Rules for this package. Read `docs/design/needs-and-actions.md` and `docs/design/economy-and-luck.md` before changing anything here.

- The world state is the single source of truth. Agents only request actions; the simulation decides whether they're possible.
- All tunable numbers come from `src/config/dials.ts`. No magic numbers in logic.
- Total positive luck in a week must stay below the rent. Keep a test that checks this.
- Kimi's points, Mando's persuadability and the luck cap follow the fortune baseline; they never jump after a single eviction.
- Everything here must run and be tested with no AI calls.
- Time must work in both real time and fast-forward, using the same logic.
