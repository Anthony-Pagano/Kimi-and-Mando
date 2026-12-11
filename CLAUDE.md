# Kimi and Mando

An AI agent simulation. Mando, a laid-back human who dreams of being an influencer, must pay rent every week, and only he can earn money. Kimi, his guardian angel, can only persuade him. Both are AI agents living in a small apartment that runs in real time (one game week is one real week, Sydney time), with a fast-forward mode for testing. Viewers watch it live in 3D.

The project is also an experiment: does a believable relationship, including resentment, emerge from memory alone?

## Start and end of every session

- **Start:** read `docs/progress.md` to see the current step, what's done and what's next. Then follow `docs/workflow.md`: branches, plans in `docs/plans/`, when to commit, and when to stop for review.
- **End:** update `docs/progress.md`. Add any decision made during the session to `docs/decisions.md`.

## Where things are

- `docs/README.md`: index of all design docs. Read the relevant design file before working on an area; don't guess from memory.
- `docs/design/`: the design, split by topic. This is the source of truth.
- `docs/decisions.md`: every decision made, with the reason.
- `docs/open-questions.md`: undecided items. Don't resolve these yourself; ask.
- `prompts/`: Mando's and Kimi's prompts. Written by the author only.
- `packages/`: the code (see `docs/design/tech-stack.md`).

## Working rules

- The author must understand every line of code. Explain every change in plain words, including why it's built that way.
- Build one milestone step at a time, in the order in `docs/design/roadmap.md`, and stop for review after each step.
- When the design docs don't cover something, ask instead of guessing. Once answered, record it in `docs/decisions.md` and the relevant design file.
- The author writes the agent prompts. Only change files in `prompts/` when the author asks, or after asking with reasons and getting a yes.
- Keep every tunable number in `packages/sim/src/config/dials.ts`, matching `docs/design/dials.md` and the tables in the design files. No magic numbers elsewhere.
- Keep the AI provider and model as a single setting.
- Never pass one agent's thoughts into the other agent's prompt. Only speech and actions pass between them. Keep a test that checks this.
- Don't create packages or folders before the current step needs them.
- Commits: the author is the only author. No co-author lines and no mention of Claude or AI in commits or pull requests. Anything may be committed except secrets (`.env`, API keys). Never merge or push unless the author asks.

## Tech stack

- TypeScript everywhere, as an npm workspaces monorepo: `packages/shared` (types), `packages/sim` (simulation), `packages/agents` (AI agents). `packages/server` and `packages/viewer` come later.
- AI responses are validated against the shared types (Zod) before they touch the world.
- World rules (needs, actions, rent, the luck cap) are tested with no AI calls.
- Commands: `npm test` runs all tests; `npm run typecheck` checks types across packages. Keep both passing.
