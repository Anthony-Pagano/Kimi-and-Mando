# Progress

## Current step

**Step 4: Add Kimi.** Built on branch `step-4-add-kimi` (plan: `plans/2026-12-11-step-4-add-kimi.md`). Waiting for the author's review. Step 3 is merged into `main`.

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
- Step 3, one agent (2026-12-11):
  - Mando's view of the world as prompt text: feelings as words, surroundings, memory, and only the actions possible now. Never shows luck, fortune, points, or that an item was hidden.
  - Short-term memory (last 10 actions, 50 thoughts).
  - The prompt is the author's `prompts/mando.md`: the part above `<!-- CHANGING PART -->` is sent as written; code fills the `{{placeholders}}` below it each turn.
  - Every reply is validated with Zod; bad replies and impossible actions become a reason he sees next turn.
  - OpenRouter client for DeepSeek V4.1 Flash, zero data retention only.
  - Brain loop: thinks only when idle, after an action finishes, when a feeling changes, or every 15 minutes.
  - A game day with the real AI ran from the command line (now `npm run live`).
- Step 4, add Kimi (2026-12-11):
  - **Kimi as an AI agent**, from the author's `prompts/kimi.md`:
    - 13 paid actions plus `wait`, with a weekly points budget (50 at the start) that resets at the rent deadline;
    - a refused action costs nothing.
  - **Her help changes his actions:**
    - a set-up camera makes filming cheaper and more fun;
    - her idea raises a video's viral chance;
    - a prepped meal gives +60 hunger.
    - Her note, plan and laid-out clothes appear in his prompt.
  - **Hiding:** she can hide the controller or phone. He can search (40%) or stumble on it (3% an hour), and may work out she did it.
  - **Talking:**
    - Mando can talk to Kimi, and speech passes between them.
    - Each thought stays in its thinker's memory, and a 12-hour test with marked thoughts checks that.
    - Talking stops at 6 lines in a row until someone acts.
  - **The live run:** `npm run live` runs both; `--show-prompt mando|kimi` prints either prompt.

## Next

1. ~~**World state:** time, needs, money, apartment mess, fridge contents and item locations. Clock ticking and needs changing with no AI.~~ Done.
2. ~~**Actions:** a few of Mando's actions as plain functions that change the world state, tested without AI.~~ Done.
3. ~~**One agent:** Mando alone, returning thought, speech and action.~~ Done; live runs work.
4. ~~**Add Kimi:** her actions, her points, and speech passed between them with thoughts kept private.~~ Built; waiting for review.
5. **Fast-forward:** run a whole simulated day in a few minutes and read the log.

## Setup questions: answered (2026-12-11)

The 21 questions from setup are settled. The author answered rent: it's taken automatically, and money left over goes to wants, things for the apartment like a gaming chair (designed later). The author asked Claude to set every other number for balance. All are in `dials.ts`, the design files and `decisions.md`. They're starting values to tune in fast-forward.

## Frontend (viewer)

Built in parallel with the simulation, from the author's viewer brief, one step at a time with a review stop after each. Branches `viewer-step-N-…`; plans in `packages/viewer/plans/`; rules in `packages/viewer/CLAUDE.md`; look in `docs/design/art-style.md`.

**Current step:** viewer step 3 (apartment). Each step is reviewed by a fresh reviewer, fixed, and merged into the local `main` (the author asked for this instead of stopping after each step).

**Done:**

- Step 0, art style (2026-12-11): `docs/design/art-style.md` holds the author's spec word for word; `packages/viewer/CLAUDE.md` holds the viewer's rules.
- Step 1, setup (2026-12-11):
  - `packages/viewer`: a Vite + TypeScript three.js app in the workspaces. `npm run dev -w @kimi-mando/viewer` opens it at http://localhost:5173.
  - An empty stage: cream floor, one rounded test block, soft hemisphere fill and a warm key light with blurred shadows. Drag to orbit, scroll to zoom, right-drag to slide along the floor; the camera can't go under the floor. The floor's far edge fades into the background.
  - Every visual number is in `src/config/visuals.ts`. Tests check the stage is built from the config, that shadows reach every floor corner, and that the camera limits make sense.
  - Reviewed by a fresh reviewer against the brief: no rule breaks. Fixed: panning could sink the camera under the floor; the shadow area missed two floor corners (and its test checked the wrong thing); filmic tone mapping would have shifted the palette colours; the matte material's numbers were outside the config.

- Step 2, mock data (2026-12-11):
  - `src/data/feed.ts`: what any source sends. Each update is the world state plus an ordered log of events and turns (thought, speech, action, and whether it went ahead and how the words went: aloud, written or unheard). `WorldSource` is the interface a live server connection will implement later.
  - `src/data/mock-script.ts`: a hand-written day (wake, scroll, shower, breakfast, shift, gaming, filming, posting, dinner, TV, bed), with a refused action, a written idea and words he doesn't hear. Checked against the shared reply schemas.
  - `src/data/mock-source.ts`: plays the day one beat every 4 seconds and loops. It never simulates; it only ends actions when their time is up.
  - The viewer logs each update to the browser console for now.

- Step 3, apartment (2026-12-11):
  - A dollhouse seen from the front right: bedroom and bathroom on the left, open-plan kitchen and living area on the right; full back and left walls, 1 m inside walls, a low rim at the front and right with the front door.
  - Rounded toy furniture: couch, TV, coffee table, rug, front door; counter with stove and sink, fridge, table and stool; bed, nightstand with a glowing lamp, desk with camera and ring light facing into the room, stool; shower, basin, toilet.
  - Everything is config data (`VISUALS.apartment`): rooms, walls with doorways, furniture as lists of rounded parts. Tests check each piece sits in its room and on what holds it up, each wall runs along its line, and each doorway is open edge to edge.

**Next:** step 4, placeholder characters moving to the right spot for each action.

**Open (viewer):**

- Moods (Mando's expressions, Kimi's smoke and flame) aren't in the shared types; the mock will drive them until the design says what causes them.
- The scoreboard in `design/viewer.md` (weeks survived, evictions) isn't in the viewer brief's steps, and the shared types don't track weeks or evictions yet.
- `docs/README.md` doesn't list `design/art-style.md` yet (the brief limits edits to other docs).
- **Before step 7 (history):** a visitor who arrives late gets only the latest update. A live server will need to send recent history too (a backlog message or a `history()` on the source).
- `docs/design/art-style.md` keeps the author's words (Mixamo auto-rigger); the author's later overnight instruction to rig Mando in Blender is recorded in `decisions.md` (Viewer). Update the art style's animation plan if the author agrees.
- **Before step 8 (moods):** the mock's state never changes beyond rooms and actions: coins, needs and Kimi's help stay at their starting values even after a shift. Moods need a cause; until the design gives one, beats could carry mood or state changes as script data.

## Still open, for later steps

- **Wants:** the list of things Mando can buy, their costs and effects (in `open-questions.md`).
- **Rent isn't taken yet:** the deadline resets Kimi's points, but nothing collects the rent or evicts. Needed before a whole-week run.
- **Lies and long-term memory:** being caught hiding something goes into Mando's short-term memory only. Uncovered lies and big events wait for the memory step.

## Notes from the last session

- Step 3 was reviewed by a fresh reviewer: no critical problems. Fixed: the API key could leak into the log through a malformed-key error; an unusual reply shape could crash the run; options now say lengths go in steps of 5; OpenRouter must use hosts that honour JSON mode.
- **Cost to watch:** about 100 AI calls a game day when Mando idles, as designed. If he chains many 5-minute actions it can reach about 290, because every finished action triggers a turn.
- `prompts/mando.md` is in place (added at the author's request, with two approved changes to the `minutes` line: adding it, then showing it as a number, because the first live run sent `"20"` as text). The code fills its placeholders and accepts its answer shape.
- First live run (3 game hours, 7 calls) cost about $0.002. The key lives in the git-ignored `.env`.
- Full-day live runs: with the first prompt he took a shift unprompted, so the author made his prompt say he never works on his own. The rerun (33 calls) had no shifts: he scrolled, filmed and posted three videos, and ended on 47 coins. Two of 33 replies were rejected (an unknown action with `minutes: 0`, and a reply missing `thought`). He corrected himself the next turn. The log doesn't keep the raw reply, so the exact text is unknown.
- Content rebalance: posts pay about 2 coins and filming costs 25 energy. With the numbers alone he still filmed 5 videos in a day, quoting "filming doesn't feel like work" from his prompt. The author approved changing that line to "the fun kind of work, but it takes it out of you". The next run had 2 videos on Wednesday, then gaming and sleep, and 1 on Thursday morning. No shifts; he ended on 35 coins. The author then asked for him to be excited to film while still being drained by it. The line became "the best part of your day … buzzing … the next idea can wait till tomorrow". The next run had one video a day, pitched with real enthusiasm, and no shifts. One reply was rejected for `minutes: 0` on a fixed-length action; this is the second time a model has written 0 for "not applicable". With the author's OK, `minutes: 0` now counts as not given, like `null`.
- **Before the first live run:** copy `.env.example` to `.env` and add an OpenRouter key. `npm run live -- --show-prompt mando` shows exactly what he'll receive. Not verified yet: whether a zero-data-retention host serves DeepSeek V4.1 Flash. If none does, every turn logs "AI request failed".
- Step 4 was reviewed by a fresh reviewer: no critical problems. Fixed:
  - The fridge could show more prepped meals than meals (he ate or cooked the meal she was prepping).
  - A failed AI call with speech waiting retried every tick instead of waiting for the heartbeat.
- **Live day with both agents** (96 AI calls, no rejected replies or failed calls, the key not in the log):
  - Kimi staged everything overnight (clothes, camera, idea, plan), waited until he woke, then nudged once. He worked a shift. He also filmed 3 videos and ended on 37 coins.
  - She waited 47 times. While he slept she checked in about every 40 minutes, repeating nearly the same thought each time, which uses calls but no points.
- After telling Kimi that videos almost never pay (74 AI calls, no failures):
  - She spent nothing on content (before: 5 points on ideas and the camera). She backed his filming in words while steering him to a shift, and he worked one. He ended on 61 coins and she on 39 points.
  - Once she tried to say "Deal…" with `wait`, which was refused because waiting is silent, so he never heard it.
- From the step 4 review, left for later:
  - **Kimi's monologues:** while he's in a long small action (TV), her finished talking actions re-trigger her, so she can say 6 lines he can't answer for 30 minutes. That burns points and calls.
  - **Kimi's memory fills up:** her 10 action slots fill with his routine ("started", "finished", what he said), so she forgets her own earlier attempts.
  - **Dials out of step with the code:** `observeMando`, `thinkOrReflect` and `prepMeal.fridgeMeals` are no longer used.
  - **At 0 points, Kimi can't answer him:** talking costs a point and waiting must be silent.
- Small things left for later (decide when they matter):
  - Each action uses two of the 10 memory slots (started and finished), so he remembers about 5 actions. Is "about 10 actions" meant as 10 lines or 10 actions?
  - No length cap on thoughts and speech; a runaway model could make prompts very long.
  - Rejection reasons are in the third person ("He doesn't have his phone").
  - No request timeout; a stalled provider pauses a fast-forward run for minutes.
  - Extra fields in a reply are silently dropped rather than rejected.
  - From earlier steps: time-unit constants, "Sept" label width, a daylight-saving sweep test.
