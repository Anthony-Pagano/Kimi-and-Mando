# Workflow

How every roadmap step is built, by the author or any coding agent. Follow it in order. If you're an agent with the `superpowers` skills, each stage names the skill to load; without them, follow the written steps, which say the same thing.

## At the start of every session

1. Read `docs/progress.md`: the current step, what's done, what's next.
2. If the current step has a plan in `docs/plans/`, read it and carry on from the first unticked box.
3. Check the branch: `git status` and `git branch`. Work happens on the step's branch, never on `main`.

## One roadmap step, start to finish

### 1. Branch

One branch per roadmap step, made from `main`, named `step-N-short-name` (for example `step-2-actions`). Only the author merges into `main` or pushes. An agent never merges or pushes unless the author asks.

### 2. Plan (skill: `superpowers:writing-plans`)

- Write the plan to `docs/plans/YYYY-MM-DD-step-N-short-name.md`.
- The plan lists the files, the exact function names and types, and the tests for each task. It argues from the design docs, which stay the source of truth.
- If the design docs don't cover something, ask the author before writing that part of the plan, then record the answer in `docs/decisions.md` and the design file.
- Commit the plan and start building. The author doesn't approve plans separately; they review the finished step. Stop before building only if the plan depends on a design question the author hasn't answered.

### 3. Build, task by task (skills: `superpowers:executing-plans` or `superpowers:subagent-driven-development`, plus `superpowers:test-driven-development`)

For each task in the plan:

1. Write the test first and run it to see it fail.
2. Write the smallest code that makes it pass.
3. Run `npm test` and `npm run typecheck`. Both must pass.
4. Commit (see "Commits" below), then tick the task's boxes in the plan.

### 4. Check before saying it's done (skill: `superpowers:verification-before-completion`)

Run `npm test` and `npm run typecheck` fresh and show the output. Never report a step as done, or tests as passing, without that output.

### 5. Review (skill: `superpowers:requesting-code-review`)

- One review of the step's branch.
- For a small change, one review is enough; don't loop reviews.
- Fix real problems, then re-run the checks from stage 4.

### 6. Hand over and stop

1. Update `docs/progress.md`: current step, what's done, what's next, notes.
2. Add any decision to `docs/decisions.md`.
3. Commit those.
4. Explain to the author, in plain words, what was built and why.
5. **Stop** and wait for the author's review. Don't start the next step.

The author reviews, then merges the branch into `main` (skill for agents asked to help: `superpowers:finishing-a-development-branch`).

## Commits

- **When:** after each plan task once its tests and the typecheck pass, after writing a plan, and after updating the progress docs. Never commit failing tests or a broken typecheck.
- **Author:** the author is the only author. Use the repo's git identity as it is. No `Co-Authored-By` lines, no "Generated with" lines, and no mention of Claude, AI or agents in commit messages or pull requests.
- **Message:** a short summary in the imperative ("Add Sydney clock and rent deadline"), then optional bullet points saying what changed and why.
- **Never commit:** secrets (`.env`, API keys), or any change to `prompts/` (only the author edits prompts, and the author commits them).

## Where things go

| What | Where |
| --- | --- |
| Design (source of truth) | `docs/design/` |
| Plans for each step | `docs/plans/` |
| Decisions and why | `docs/decisions.md` |
| Undecided items | `docs/open-questions.md` (ask the author; don't resolve them yourself) |
| Current status | `docs/progress.md` |
| Tunable numbers | `packages/sim/src/config/dials.ts` only |
| Agent prompts | `prompts/` (author only) |
