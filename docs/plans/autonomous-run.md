# Autonomous run: the brief

Agreed with the author on 2026-12-11 before they left. This file is the brief for the rest of the run. CLAUDE.md and docs/workflow.md still apply, except where this file changes how review and hand-over work.

## The steps, in order, and what "done" means

1. **Step 5, fast-forward (finishing).** Done when the three test weeks of Mando's softened early-week line are recorded, and the review agent signs off.
2. **Step 6, weekly cycle:**
   - **What it covers:** rent taken at 12am Monday (Sydney time), the harsh eviction (see `decisions.md`), the instant-noodle food floor, weekly luck, and fortune and belief updates.
   - **Done when:**
     - tests cover every rule;
     - a 3-week fast-forward run with no AI breaks no rules;
     - one live 2-week run shows a rent day (and an eviction, if one happens) that reads sensibly in the log.
3. **Step 7, memory and relationships:**
   - **What it covers:** long-term memory, a weekly reflection at each rent deadline, and lies being uncovered.
   - **Done when:**
     - a live 2-week run shows week-1 events shaping the week-2 prompts;
     - the privacy test still passes.
4. **Step 8, world server (`packages/server`):**
   - **What it covers:** real time and fast-forward, saving and loading the world, and live updates.
   - **Done when:**
     - the server survives a restart without losing the world;
     - the viewer shows a live fast-forward run end to end.

## Merging

When the review agent says a step is done, merge it into `main` locally (fast-forward). This includes step 5. **Never push.**

## Spending

- Up to **$3** on live AI runs in total while the author is away. The key had used $1.42 when the run began, so stop live runs when its usage reaches **$4.42**.
- Check the key's usage on OpenRouter before each live run, and keep a running total in `docs/progress.md`.
- At the limit, carry on with everything that needs no AI calls.

## Prompts

- **Never edit `prompts/mando.md` or `prompts/kimi.md`.** Suggestions go in `docs/prompt-suggestions.md`, each with the exact wording, the reason, and the log that shows the problem.
- **New prompt text a step needs** (such as the weekly reflection):
  - write it as `prompts/reflection-mando.md` and `prompts/reflection-kimi.md`;
  - put a line at the top: "DRAFT: written while the author was away";
  - list each draft in `prompt-suggestions.md` for the author to rewrite.
- **The one exception:** Mando's softened early-week line was the author's own request before the brief. It's committed once its test runs finish.

## The review agent stands in for the author

At the end of each step, start a fresh review agent on the most capable model, and give it the branch diff, the plan and the design docs. It:
- finds real problems. Critical and Important ones are fixed with a failing test first;
- decides whether the step is done, and settles design calls the docs don't cover. Each decision is recorded in `docs/decisions.md`, marked "(provisional: made while the author was away)";
- says whether to go on to the next step.

The reviewer can't decide these:
- prompt changes, which go to suggestions;
- open questions that change how the game feels to watch. For those, pick the safest option that keeps building moving, and record it as provisional;
- spending past the budget.

## The frontend session

- **Which session:** the frontend session is the peer called **"Blender connection"**. Talk to it with SendMessage.
- **Who owns what:**
  - Backend (this session): `packages/shared`, `sim`, `agents` and `server`.
  - Frontend: `packages/viewer` only. Changes it needs in `shared` are requested, not made.
- **The contract:** `docs/design/server-protocol.md`, written before the server step starts and shared with the frontend session before either side builds against it.
- **What the server sends the viewer:** JSON over a WebSocket.
  - A full snapshot on connect.
  - Then every tick's world and events.
  - Then every turn: who, thought, speech, action and outcome.
  - The viewer may show both agents' thoughts, because it's for the audience.
- **What the viewer sends the server:** only speed controls (pause, real time, fast-forward).
- **Privacy on the wire:** agents' prompts are built inside the server and never pass through the viewer. Nothing sent to an agent ever contains the other agent's thoughts.
- After step 8, work with the frontend session until the viewer shows a live fast-forward run end to end.

## When to stop

Stopping is a **last resort**. The author wants as much done as possible on their return. Before stopping, find a way around:
- **Out of budget:** keep building and testing without AI.
- **Blocked by a prompt problem:** write the suggestion and move on to work the problem doesn't block.
- **Reviewer says stop:** fix what it found and ask it again.
- **Anything near secrets:** never print or commit the key. Use a safe alternative, such as running locally instead of on hosting that needs a new account.

Stop only when nothing useful is left that can be done safely. Write why at the top of `docs/progress.md`.

## Rules that never bend

- The author is the only author: no co-author lines, and no mention of Claude or AI in commits or pull requests.
- Never commit `.env` or API keys, and never print the key, even in errors.
- Never push.
- Every tunable number goes in `packages/sim/src/config/dials.ts`.
- One agent's thoughts never reach the other agent's prompt. That test stays passing.

## Hand-over

Keep `docs/progress.md` current enough to catch up from alone. At the top, list:
- what's done;
- what the reviewer decided;
- any prompt suggestions waiting;
- what was spent;
- anything that's stuck.
