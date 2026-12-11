# Step 4: Add Kimi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow `docs/workflow.md` for branches, commits and review.

**Goal:** Kimi joins as a second AI agent. She has a weekly points budget and her design's actions. Speech passes between the two, and thoughts never do. Mando gets "talk to Kimi" and "search for a missing item". `npm run live` runs both and prints everything.

**Architecture:**
- `packages/shared`: Kimi's action list, her state, the help she leaves for Mando, new events, and her answer schema.
- `packages/sim`: her actions are checked, started and finished like his. Her points are paid up front and reset each week. Her help changes his actions (camera, idea, prepped meal). Hidden items can be found by searching or by stumbling on them.
- `packages/agents`:
  - Prompt files take a placeholder list per agent. Kimi has her own view, turn and thinking triggers.
  - One run loop (`runBoth`) ticks the world and gives each agent turns. It passes speech between them, and keeps each thought in its thinker's memory only.

**Tech Stack:** as before (TypeScript, Vitest, Zod, tsx, OpenRouter).

**Spec:**
- `docs/design/needs-and-actions.md` ("Kimi", "Hidden items");
- `docs/design/brain-loop.md`;
- `docs/design/economy-and-luck.md` ("Kimi's points");
- `docs/design/memory.md`;
- `prompts/kimi.md`, the author's template, which sets her placeholders and answer shape.

## Global Constraints

- Every number comes from `DIALS` (`kimiActions`, `kimiPoints`, `hiddenItems`, `thinking`, `memory`). No magic numbers.
- **Privacy, and a test keeps it:**
  - Mando's thoughts never reach Kimi's prompt, and hers never reach his.
  - Mando never sees points, costs, fortune or luck, and never learns an item was "hidden"; he just can't find it.
- Every AI reply is validated (Zod), and every impossible action is rejected with a reason. Nothing is quietly fixed.
- `prompts/` files are the author's. Code fills their placeholders.
- Commits: the author is the only author, with no mention of AI.

## Rulings (design gaps decided here; recorded in `docs/decisions.md`)

1. **No observe or think actions.** "Observe Mando" and "Think or reflect" aren't separate choices: every turn already shows her his situation and asks for a thought. `wait` is her free choice.
2. **When her speech reaches him:**
   - **The four talking actions** are `talkToMando`, `encourageOrPraise`, `guiltTrip` and `bringUpPastFailures`. They need speech, and Mando must be able to hear: at home, awake, and not in a big action.
   - **The three writing actions** are `leaveNote`, `makePlan` and `prepareContentIdea`. Her speech is the written note, plan or idea; it isn't said aloud, and it's required.
   - **Any other paid action:** her speech is said aloud if he can hear. If he can't, it goes nowhere, and her memory says he didn't hear.
   - **`wait`:** speech is rejected, because talking costs a point (her prompt says waiting is silent and free).
3. **Using her help:**
   - A note is read on his first turn at home, then kept in his memory.
   - A plan lasts the Sydney day it was made.
   - An idea lasts until he films. The video he films carries it, and posting it uses the idea's odds.
   - The camera set-up lasts until he films.
   - Laid-out work clothes last until he starts a shift or late-night grind.
   - A prepped meal is eaten first by "eat from fridge", for +60 hunger instead of +35.
4. **Hiding:**
   - The controller can't be hidden while he's gaming.
   - The phone can only be hidden while it isn't on him or he's asleep.
   - A found controller goes back to the living area; a found phone goes back with him.
5. **Finding hidden items:**
   - Each search rolls separately for each hidden item.
   - Stumbling is checked every tick while he's awake at home, at `chancePerHour × tick/60`.
   - Being caught goes into his short-term memory for now. Long-term memory and uncovering lies come in the memory step.
6. **`bringUpPastFailures`** is always available. With no long-term memory yet, she uses what she remembers.
7. **Kimi's thinking:**
   - She only thinks while idle.
   - She thinks right away when he speaks to her, when her action finishes, when he gets home, or when a big action of his finishes.
   - Her heartbeat is 15 minutes while he's home and awake. While he's out or asleep, she checks every 30 to 60 minutes, drawn after each of her turns.
8. **Turn order:** in each tick, Mando goes first, then Kimi, so she reacts to what he just did. Her speech reaches him and he answers on a later tick.
9. **Conversation cap (6):**
   - Every delivered line of speech counts.
   - Any action that isn't talking resets the count: for him, anything but `talkToKimi`; for her, anything but the four talking actions or `wait`.
   - At the cap, talking actions are left out of the options, and choosing one is rejected.
10. **Mando's `talkToKimi`** needs speech; choosing it with nothing to say is rejected.
11. **Points** reset to `floor(35 + 25 × fortune)` when the weekly rent deadline passes. Taking the rent itself isn't built yet; it's noted in progress for a later step.
12. **One run command:** `npm run live` replaces `npm run mando`. It runs both agents, and `--show-prompt mando|kimi` prints either prompt.

## File map

| File | What it does |
| --- | --- |
| `packages/shared/src/world.ts` | `MANDO_ACTIONS` + `talkToKimi`, `searchForItem`; `KIMI_ACTIONS`; `KimiState`, `KimiActivity`, `KimiHelp`; activity boosts; `ideaVideos`; new events |
| `packages/shared/src/agent-response.ts` | `kimiResponseSchema` |
| `packages/sim/src/kimi/kimi-catalogue.ts` | Her costs, lengths, which actions talk or write |
| `packages/sim/src/kimi/kimi-actions.ts` | `checkKimiAction`, `startKimiAction`, `finishKimiAction`, `weeklyPoints` |
| `packages/sim/src/items/hidden-items.ts` | Finding items by search or stumble, and catching her |
| `packages/sim/src/kimi/help.ts` | `planFor(world)`, `readNote(world)`: help Mando sees |
| `packages/sim` existing files | Mando's actions use her help; the tick finishes her actions, rolls stumbles and resets points |
| `packages/agents/src/prompt/prompt-file.ts` | Placeholder lists per agent |
| `packages/agents/src/perception/kimi-view.ts` | `kimiPromptValues`, `kimiOptions` |
| `packages/agents/src/perception/mando-view.ts` | Her help, what she just said, the new options, the cap |
| `packages/agents/src/brain/describe-event.ts` | Events as Mando sees them, as Kimi sees them, and for the log |
| `packages/agents/src/brain/kimi-turn.ts` | One turn for Kimi |
| `packages/agents/src/brain/triggers.ts` | `kimiTrigger`; Mando also thinks when she speaks |
| `packages/agents/src/brain/run-both.ts` | `runBoth` (replaces `run-day.ts`) |
| `packages/agents/src/run/run-live.ts` | `npm run live` (replaces `run-mando.ts`) |

## Review Focus

1. **A thought leaking across.** A line in one agent's memory or perception built from the other's reply object instead of only its `speech`.
2. **A hidden item showing up in his prompt** through Kimi's activity line (`hideController`) or a log-derived memory line.
3. **Points going negative or charged twice.** For example, a rejected action still charging her.
4. **Two turns in one tick leading to a loop.** For example, her speech triggering him within the same tick.
5. **The cap or speech rules rejecting every option**, so an agent is stuck with nothing valid.

---

### Task 1: Shared types for Kimi

**Files:** Modify `packages/shared/src/world.ts`, `agent-response.ts` (+ test), `packages/sim/src/world/create-world.ts` (+ test), `packages/sim/src/actions/catalogue.ts` (places for the two new Mando actions).

**Interfaces (produces):**
```ts
export const KIMI_ACTIONS = ["wait","talkToMando","encourageOrPraise","leaveNote","makePlan","prepareContentIdea","setUpCamera","layOutWorkStuff","prepMeal","tidyApartment","guiltTrip","bringUpPastFailures","hideController","hidePhone"] as const;
export type KimiActionName = (typeof KIMI_ACTIONS)[number];
export interface KimiRequest { readonly action: KimiActionName; readonly words: string } // words = her speech
export interface KimiActivity { readonly action: KimiActionName; readonly startedAt: EpochMs; readonly endsAt: EpochMs; readonly words: string }
export interface KimiState { readonly points: number; readonly activity: KimiActivity | null }
export interface KimiHelp {
  readonly note: string | null;
  readonly plan: { readonly text: string; readonly madeAt: EpochMs } | null;
  readonly contentIdea: string | null;
  readonly cameraSetUp: boolean;
  readonly workStuffLaidOut: boolean;
}
// Activity gains: readonly boosts?: { readonly camera?: boolean; readonly idea?: boolean; readonly preppedMeal?: boolean }
// ContentStats gains: readonly ideaVideos: number  (unposted videos filmed with her idea)
// WorldState gains: readonly kimi: KimiState; readonly help: KimiHelp
// WorldEvent gains:
//   { type: "kimiActionStarted"; at; action: KimiActionName; words: string }
//   { type: "kimiActionFinished"; at; action: KimiActionName; words: string }
//   { type: "itemFound"; at; item: ItemName; searching: boolean; caughtKimi: boolean }
//   { type: "newWeek"; at; points: number }
export const kimiResponseSchema // { thought: string min 1, speech: string, action: z.enum(KIMI_ACTIONS) }
```
`MANDO_ACTIONS` gains `talkToKimi` and `searchForItem` (both `"anywhere"`).

- [x] Tests:
  - `createWorld` gives Kimi 50 points, no activity, empty help and `ideaVideos: 0`.
  - `kimiResponseSchema` accepts `{thought, speech, action: "wait"}`; rejects `"observeMando"`, `"workShift"` and a missing thought.
- [x] Run (fails), implement, `npm test` + `npm run typecheck` pass, commit "Add Kimi's state and actions to the world types".

### Task 2: Kimi's actions in the simulation

**Files:** Create `packages/sim/src/kimi/kimi-catalogue.ts`, `kimi-actions.ts` (+ test). Modify `world/tick.ts` (+ test), `index.ts`.

**Interfaces:**
```ts
export const TALKING_ACTIONS: readonly KimiActionName[]; // talkToMando, encourageOrPraise, guiltTrip, bringUpPastFailures
export const WRITING_ACTIONS: readonly KimiActionName[]; // leaveNote, makePlan, prepareContentIdea
export function kimiCost(action: KimiActionName): number;
export function kimiMinutes(action: KimiActionName): number; // wait = 0
export function mandoCanHear(world: WorldState): boolean; // home, awake, not in a big action
export function weeklyPoints(fortune: number): number;
export function checkKimiAction(world: WorldState, request: KimiRequest): string | null; // reasons in second person ("You don't have enough points…")
export type KimiStartResult = { ok: true; world: WorldState; event: WorldEvent | null } | { ok: false; reason: string }; // wait: ok, world unchanged, event null
export function startKimiAction(world: WorldState, request: KimiRequest): KimiStartResult; // pays points now
export function finishKimiAction(world: WorldState): StepResult; // applies help, clears activity
```
- [x] Tests (`kimi-actions.test.ts`):
  - Costs from dials; points are paid at the start.
  - "Not enough points" is rejected, and her points don't change.
  - Busy is rejected.
  - Talking: rejected when he's away, asleep or gaming; needs words.
  - `wait` with words is rejected; `wait` without words leaves the world unchanged.
  - Writing actions need words.
  - `leaveNote` only while he's away.
  - `prepMeal` needs an unprepped meal, and finishing it makes `preppedMeals + 1`.
  - `tidyApartment` takes mess down 30 at the end.
  - `setUpCamera` and `layOutWorkStuff` set their flags and are rejected when already set.
  - `prepareContentIdea` sets the idea; `makePlan` sets the plan with `madeAt`.
  - `hideController` is rejected while he's gaming.
  - `hidePhone` is rejected while the phone is on him and he's awake, and allowed while he's asleep.
  - Hiding sets the item to `"hidden"`.
- [x] Tests (tick):
  - Her activity finishes on time with a `kimiActionFinished` event.
  - Crossing the rent deadline resets her points to `weeklyPoints(fortune)` and emits `newWeek`.
- [x] Implement, check, commit "Add Kimi's actions and weekly points".

### Task 3: Mando uses her help, talks, and finds hidden items

**Files:** Create `packages/sim/src/items/hidden-items.ts` (+ test), `packages/sim/src/kimi/help.ts` (+ test). Modify `actions/check-action.ts`, `start-action.ts`, `finish-action.ts`, `world/tick.ts` (+ tests), `index.ts`.

**Interfaces:**
```ts
export function hiddenItems(world: WorldState): readonly ItemName[];
export function findItems(world: WorldState, random: () => number, searching: boolean): StepResult; // rolls each hidden item, then a catch roll for each found item
export function planFor(world: WorldState): string | null; // her plan if made on the current Sydney day
export function readNote(world: WorldState): { world: WorldState; note: string | null }; // clears the note
```
- [x] Tests:
  - **Filming:**
    - With the camera set up, filming costs 12 energy instead of 25 and lowers boredom 15 an hour; the flag is used up.
    - With her idea, filming sets `boosts.idea`, the idea is used up, and the finished video adds `ideaVideos + 1`.
    - Posting while `ideaVideos > 0` rolls with her idea's odds: 0.95 rolls viral with the idea and decent without.
  - **Eating:** with a prepped meal, eating gives +60 hunger and uses one prepped meal and one meal.
  - **Shifts:** starting a shift or late-night grind clears `workStuffLaidOut`.
  - **Searching and stumbling:**
    - `searchForItem` is rejected when nothing's missing.
    - A search that finds the item puts it back and catches her at 0.6.
    - A search can also fail.
    - Stumbling happens only while he's awake at home, at the per-tick chance, with a 0.3 catch chance.
  - **`talkToKimi`:** 5 minutes, no effects.
  - **Help that expires:** `planFor` returns null on the next Sydney day; `readNote` clears the note.
- [x] Implement, check, commit "Let Mando use Kimi's help and find hidden items".

### Task 4: Prompt files for two agents, and Kimi's answer

**Files:** Modify `packages/agents/src/prompt/prompt-file.ts` (+ test), `load-prompt.ts` (+ test), `response/parse-response.ts` (+ test).

**Interfaces:**
```ts
export const MANDO_PLACEHOLDERS: readonly string[]; // existing list
export const KIMI_PLACEHOLDERS: readonly string[];  // day, time, rent, time_until_rent, mando_money, follower_count, points_left, mando_location, mando_activity, perception, apartment_state, recent_memories, long_term_memories, available_actions_with_costs
export function parsePromptFile(text: string, known?: readonly string[]): PromptFile; // default MANDO_PLACEHOLDERS
export function loadPrompt(name: "mando" | "kimi", dir?: string): string;
export function parseKimiResponse(text: string): KimiParseResult;
```
- [x] Tests:
  - Kimi's real `prompts/kimi.md` parses with `KIMI_PLACEHOLDERS`, and Mando's with his.
  - `{{points_left}}` is unknown to Mando's list.
  - `parseKimiResponse` accepts her shape and rejects an unknown action with a reason.
- [x] Implement, check, commit "Read Kimi's prompt and check her replies".

### Task 5: What each of them sees

**Files:** Create `packages/agents/src/perception/kimi-view.ts` (+ test). Modify `mando-view.ts` (+ test), `brain/describe-event.ts` (+ test).

**Interfaces:**
```ts
export interface Situation { readonly heard: string | null; readonly talkAllowed: boolean; readonly lastRejection: string | null }
export function kimiOptions(world: WorldState, talkAllowed: boolean): readonly KimiActionName[]; // what checkKimiAction allows, with dummy words for actions that need them
export function kimiPromptValues(world: WorldState, memory: ShortTermMemory, situation: Situation): Record<string, string>;
export function mandoPromptValues(world, memory, situation: Situation, display): Record<Placeholder, string>; // replaces lastRejection arg
export function availableOptions(world, talkAllowed?: boolean): readonly Option[]; // + talkToKimi (if allowed), searchForItem (if something's missing)
export function eventForMando(event: WorldEvent, world: WorldState): string | null; // null = he doesn't notice it
export function eventForKimi(event: WorldEvent): string | null;
export function eventForLog(event: WorldEvent): string;
```
- [x] Tests:
  - **Kimi's view:**
    - Her values fill every Kimi placeholder.
    - `points_left` is "50".
    - Actions show costs ("- talkToMando (1 point, 5 minutes)", "- wait (free)").
    - She sees where hidden items are ("you hid it").
    - "Mando just said to you" appears when `heard` is set.
    - The talking actions are missing when `talkAllowed` is false.
  - **Mando's view:**
    - Shows her note (when home), her plan for today, her idea, the camera, laid-out clothes and prepped meals.
    - Shows "Kimi just said to you" when `heard` is set.
    - `talkToKimi` is offered when talk is allowed, and `searchForItem` when something's missing.
    - Never shows points, cost, fortune or "hidden", even with every kind of help in place and both items hidden.
  - **Events:**
    - `eventForMando` returns null for `hideController` and `hidePhone`, and for any of her actions while he's away or asleep.
    - It describes a tidy he can see ("Kimi tidied the apartment").
    - `eventForKimi` describes his actions and finds ("Mando found the controller"), without the catch result.
- [x] Implement, check, commit "Show each agent their own view of the world".

### Task 6: Turns and triggers

**Files:** Create `brain/kimi-turn.ts` (+ test). Modify `brain/mando-turn.ts` (+ test), `brain/triggers.ts` (+ test).

**Interfaces:**
```ts
export interface KimiMind { readonly memory: ShortTermMemory; readonly lastThoughtAt: EpochMs | null; readonly nextAloneCheckMinutes: number; readonly lastRejection: string | null }
export interface TurnOutcome { world; mind; record: TurnRecord; spoken: string | null } // spoken = speech the other agent hears
export function kimiTurn(world, mind: KimiMind, client, prompt: PromptFile, trigger: string, situation, random): Promise<…>;
export function mandoTurn(world, mind, client, prompt, trigger, situation, display?): Promise<…>; // reads her note when home; rejects talkToKimi with no speech or at the cap
export function thinkingTrigger(before, after, events, lastThoughtAt, heardKimi: boolean): string | null;
export function kimiTrigger(before, after, events, mind: KimiMind, mandoSpoke: boolean): string | null;
```
- [x] Tests:
  - **Kimi's turn:**
    - A valid turn pays points, remembers her thought, and returns `spoken` only when he can hear.
    - A rejected action (not enough points) leaves her points unchanged and the reason for next time.
    - `wait` with speech is rejected.
    - Writing-action words aren't `spoken`.
  - **Mando's turn:**
    - Reading a note puts it in his memory and clears it.
    - `talkToKimi` with empty speech is rejected.
  - **Triggers:**
    - `kimiTrigger` fires on his speech, her finished action, his arrival home and his finished big action.
    - Her heartbeat is 15 minutes while he's home and awake, and `nextAloneCheckMinutes` while he's out or asleep.
    - Nothing fires while she's busy.
    - Mando's trigger fires when he hears her while idle.
- [x] Implement, check, commit "Give Kimi turns and decide when each of them thinks".

### Task 7: The run loop, privacy test and live command

**Files:** Create `brain/run-both.ts` (+ test, replacing `run-day.ts` and its test). Create `run/run-live.ts` (replacing `run-mando.ts`). Modify `package.json` scripts, `index.ts`, `README.md`.

**Interfaces:**
```ts
export interface RunOptions { minutes; mandoClient: ChatClient; kimiClient: ChatClient; mandoPrompt: PromptFile; kimiPrompt: PromptFile; random?; display?; onTurn?(who: "mando"|"kimi", record, world); onEvent?(event, world) }
export function runBoth(start: WorldState, options: RunOptions): Promise<{ world; mando: MandoMind; kimi: KimiMind; turns: number }>;
```
- [ ] Tests:
  - **Privacy:** both agents run for 12 game hours with fake clients whose thoughts are unique markers. No Kimi prompt contains a Mando marker and no Mando prompt contains a Kimi marker. Mando's prompts never match `/points|hidden|fortune|luck/i`.
  - **Speech:** his speech reaches her next prompt; her `talkToMando` speech reaches his.
  - **Cap:** six lines of back-and-forth talk, then talking actions are gone from both option lists until someone acts.
  - **Points:** they never go below 0 over the run.
- [ ] Implement:
  - `npm run live` with `--hours N` and `--show-prompt mando|kimi`.
  - The log shows each agent's thoughts, speech and actions, and her points.
- [ ] Check, commit "Run Mando and Kimi together".

### Task 8: Docs, live run, review

- [ ] Update:
  - `docs/progress.md`;
  - `docs/decisions.md` (the rulings above);
  - `docs/design/brain-loop.md`: Kimi's placeholders, and the slower check while he's asleep;
  - `docs/design/needs-and-actions.md`: speech rules and hiding rules.
- [ ] Do a live run of `npm run live -- --hours 24`. Report calls, rejections and highlights.
- [ ] Get a fresh whole-branch review, fix real problems, then hand over and stop.
