# Kimi and Mando

An AI agent simulation. Mando, a laid-back human who dreams of being an influencer, has to pay rent every week, and only he can earn money. Kimi, his guardian angel, can only try to persuade him. Both are AI agents living in a small apartment that runs in real time on Sydney time, with a fast-forward mode for testing.

The project is also an experiment: can a believable relationship, resentment included, emerge from memory alone?

The design lives in [`docs/`](docs/README.md). Current progress is in [`docs/progress.md`](docs/progress.md).

## Layout

An npm workspaces monorepo in TypeScript:

| Package | What it holds |
| --- | --- |
| `packages/shared` | Types used everywhere |
| `packages/sim` | The simulation. Every tunable number is in `src/config/dials.ts` |
| `packages/agents` | The AI agents |
| `logs/` | Saved live runs (not code) |

## Running

Needs Node.js 22.12 or newer.

```sh
npm install         # once
npm test            # run every package's tests (Vitest)
npm run typecheck   # check types in every package (TypeScript)
npm run test:watch  # re-run tests as files change
npm run day         # print a scripted day of Mando's actions (no AI)
npm run live -- --show-prompt mando   # print the prompt Mando would get, no key needed
npm run live -- --show-prompt kimi    # the same for Kimi
npm run live        # run Mando and Kimi as AI agents for a game day (needs a key in .env)
npm run live -- --hours 6             # a shorter run
npm run build       # build the 3D page
npm run server      # run the live world in real time, and watch it at http://127.0.0.1:8787/ (needs a key in .env)
npm run live -- --seed 1234           # repeat an earlier run's dice (the AI's replies still vary)
```

Each live run is also saved to [`logs/`](logs/README.md), ending with a summary.

Tests sit next to the code they test, named `*.test.ts`.
