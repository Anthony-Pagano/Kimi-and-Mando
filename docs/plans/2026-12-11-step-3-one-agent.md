# Step 3: One Agent (Mando) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow `docs/workflow.md` for branches, commits and review.

> **Changed after this plan:** once the author wrote `prompts/mando.md`, the prompt became the author's template. `response-format.ts` and `describeMandoView` were replaced by `prompt/prompt-file.ts` (split at `<!-- CHANGING PART -->`, fill `{{placeholders}}`) and `mandoPromptValues`. The answer is now flat (`action` is a name, `minutes` beside it), and there's no "do nothing". See `docs/decisions.md`.

**Goal:** Mando as an AI agent. When something worth reacting to happens, he gets a prompt (his state as feelings, what's around him, what he can do, what he recently did and thought) and returns `{ thought, speech, action }`. The response is validated, then the action is applied. Everything is printed.

**Architecture:**
- `packages/agents` holds the parts:
  - perception: Mando's view of the world, with needs as words;
  - short-term memory;
  - prompt building, using the author's `prompts/mando.md` plus the changing parts;
  - an AI client (OpenRouter, one settings object);
  - response validation (Zod schemas in `shared`);
  - the brain loop: when to think, and one thinking turn.
- A runner script plays a day in fast-forward.
- Tests use a fake AI client, so none of them call the network.

**Tech Stack:** TypeScript, Vitest, Zod 4, Node's built-in `fetch`. No AI SDK: OpenRouter speaks the plain OpenAI-style chat API.

**Spec:** `docs/design/roadmap.md` (step 3), `docs/design/brain-loop.md`, `docs/design/memory.md` (short-term), `docs/design/needs-and-actions.md` (thresholds, grogginess), `docs/design/economy-and-luck.md` ("Belief"), `packages/agents/CLAUDE.md`.

## Global Constraints

- Never write or edit `prompts/`. Code reads `prompts/mando.md` and adds only the changing parts and the machine-readable response format.
- Prompt order: stable parts first (the author's identity text, then the response format) as the system message. Changing parts (state, perception, memory, options) go in the user message.
- Every AI response is validated against the shared Zod schema before it touches the world. Invalid or impossible choices are rejected with a reason, never fixed up. The reason is shown to Mando on his next turn.
- Mando never sees luck, fortune, Kimi's points or costs. His view mustn't contain the words "fortune", "luck" or "points".
- The provider and model are one settings object (`packages/agents/src/config/model.ts`). The API key comes from the `OPENROUTER_API_KEY` environment variable or a git-ignored `.env`. Requests require zero-data-retention providers and exclude DeepSeek's own API.
- Needs are shown as words by default. A setting (`needsDisplay: "words" | "numbers" | "both"`) keeps the open question testable.
- No test makes a network call.

## Review Focus

1. **Malformed AI output:** text around the JSON, code fences, missing fields, unknown actions, `minutes: "480"`, 2.5 or NaN. Each must become a rejection with a reason, never a crash. Tested in Tasks 1 and 6.
2. **Impossible but well-formed choices** (gaming while the controller is missing): rejected by the simulation, with the reason fed into the next prompt. Tested in Task 8.
3. **Thinking while he can't act:** no AI call while Mando is busy or asleep. Tested in Task 8.
4. **The API failing** (HTTP 500, network error, empty reply): the run logs it, and Mando idles until the next trigger instead of the run crashing. Tested in Tasks 7 and 8.
5. **Secrets:** the API key never appears in logs, errors or the printed prompt. Tested in Task 7.

## File structure

| File | Responsibility |
| --- | --- |
| `packages/shared/src/world.ts` | `MANDO_ACTIONS` list; `MandoActionName` derived from it; `fortune` in world state; `statsChecked` event |
| `packages/shared/src/agent-response.ts` | Zod schemas: `actionRequestSchema`, `mandoResponseSchema` |
| `packages/sim/src/actions/finish-action.ts` | `statsChecked` event with followers gained |
| `packages/agents/src/config/model.ts` | Provider, model, key variable, reasoning effort, privacy routing |
| `packages/agents/src/config/settings.ts` | `needsDisplay` |
| `packages/agents/src/perception/feelings.ts` | Needs, grogginess, confidence and mess as words |
| `packages/agents/src/perception/mando-view.ts` | Mando's view as prompt text; the options he has right now |
| `packages/agents/src/memory/short-term.ts` | Recent actions and thoughts, trimmed to the dials |
| `packages/agents/src/prompt/build-prompt.ts` | System and user messages |
| `packages/agents/src/prompt/response-format.ts` | The JSON format Mando must answer in |
| `packages/agents/src/prompt/load-prompt.ts` | Reads `prompts/mando.md`, with a clear error if it's missing |
| `packages/agents/src/response/parse-response.ts` | Text to a validated response, or a reason |
| `packages/agents/src/ai/client.ts` | `ChatClient` and the OpenRouter client |
| `packages/agents/src/brain/triggers.ts` | When Mando thinks |
| `packages/agents/src/brain/mando-turn.ts` | One thinking turn |
| `packages/agents/src/brain/run-day.ts` | Ticks the world and runs turns when triggered |
| `packages/agents/src/run/run-mando.ts` | CLI: `npm run mando` (live) and `npm run mando -- --show-prompt` |

---

### Task 1: Shared action list and response schemas

**Files:** Modify `packages/shared/src/world.ts`, `packages/shared/src/index.ts` and `packages/shared/package.json` (add `zod`; the test script becomes `vitest run`). Create `packages/shared/src/agent-response.ts` and `agent-response.test.ts`.

**Interfaces (Produces):**
```ts
export const MANDO_ACTIONS = ["workShift", /* ...same 17 names, same order... */ "doDishes"] as const;
export type MandoActionName = (typeof MANDO_ACTIONS)[number];
export const actionRequestSchema: z.ZodType<ActionRequest>;  // { action: enum(MANDO_ACTIONS), minutes?: positive integer }
export const mandoResponseSchema;                             // { thought: non-empty string, speech: string, action: actionRequestSchema | null }
export type MandoResponse = z.infer<typeof mandoResponseSchema>;
```

- [x] **Step 1:** Tests:
  - A valid response parses.
  - `action: null` parses.
  - Each of these fails: an unknown action, `"talkToKimi"`, `minutes: "480"`, `minutes: 2.5`, `minutes: 0`, a missing `thought`, `speech: 5`.
- [x] **Step 2:** Run `npx vitest run packages/shared`. Expected: FAIL (module missing).
- [x] **Step 3:** Implement. Run `npm install zod@^4.6.7 -w @kimi-mando/shared`.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Add the shared action list and response schemas`.

### Task 2: Fortune and the stats event

**Files:** Modify `packages/shared/src/world.ts` (`fortune: number` on `WorldState`, and the event below), `packages/sim/src/world/create-world.ts`, `packages/sim/src/actions/finish-action.ts`, their tests, `packages/sim/src/demo/print-day.ts` (describe the new event) and `packages/sim/src/index.ts` (also export `lengthRange` and `isAsleep`).

**Interfaces (Produces):** `| { type: "statsChecked"; at: EpochMs; followers: number; gained: number }`, where `gained = followers - followersAtLastCheck` before the check. `createWorld` sets `fortune: DIALS.fortune.starting`.

- [x] **Step 1:** Tests:
  - A new world has fortune 0.6.
  - Checking stats with 150 followers and a last check at 100 gives a `statsChecked` event with `gained: 50`.
- [x] **Step 2:** Run `npx vitest run packages/sim`. Expected: FAIL.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Add fortune and the follower-stats event`.

### Task 3: Feelings

**Files:** Create `packages/agents/src/config/settings.ts`, `packages/agents/src/perception/feelings.ts` and `feelings.test.ts`. Modify `packages/agents/package.json` (depend on `@kimi-mando/shared` and `@kimi-mando/sim`). Delete the agents setup placeholder test and export.

**Interfaces (Produces):**
```ts
export type NeedsDisplay = "words" | "numbers" | "both";
export const AGENT_SETTINGS: { readonly needsDisplay: NeedsDisplay };   // "words"
export function describeNeeds(needs: Needs, display: NeedsDisplay): readonly string[];  // one line per need
export function isGroggy(world: WorldState): boolean;                   // woke within grogginessMinutesAfterWaking
export function describeConfidence(belief: number, fortune: number): string;
export function describeMess(mess: number): string;
```

Word bands come from the dial thresholds. They are strict, as `dials.ts` says.

| Need or measure | Words, from lowest to highest |
| --- | --- |
| Hunger | starving, hungry, not hungry |
| Cleanliness | grubby (wants a shower), clean enough |
| Energy | exhausted, tired, fine |
| Boredom | content, restless, too bored to face work, unbearably bored |
| Mess | tidy, messy, filthy |

Confidence = `belief - (persuadability - 1) * persuadabilityWeight`, where persuadability = `persuadability.base - fortune`, clamped to 0 to 100. Bands, highest first: sure it'll all work out, confident, relaxed about money, worried about money, panicking about money.

The line formats are:
- Words: `Hunger: hungry`.
- Numbers: `Hunger: 34/100`.
- Both: `Hunger: hungry (34/100)`.

- [x] **Step 1:** Tests, one per band edge:
  - Hunger 14 is starving, 15 is hungry, 40 is not hungry.
  - Boredom 50 is content, 51 restless, 76 too bored to face work, 91 unbearably bored.
  - Each display format renders as above.
  - `isGroggy` is true 30 minutes after waking, false at 61 minutes, and false when `wokeAt` is null.
  - Confidence with belief 60 and fortune 0.6 is "confident" (64).
  - Confidence with belief 60 and fortune 0 is "worried about money" (40, not above 40).
- [x] **Step 2:** Run `npx vitest run packages/agents`. Expected: FAIL.
- [x] **Step 3:** Implement. The words live in one table at the top of `feelings.ts`, with a comment saying the author may move them into `prompts/` later.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Describe Mando's needs and mood as feelings`.

### Task 4: Short-term memory

**Files:** Create `packages/agents/src/memory/short-term.ts` and its test.

**Interfaces (Produces):**
```ts
export interface MemoryEntry { readonly at: EpochMs; readonly text: string }
export interface ShortTermMemory { readonly actions: readonly MemoryEntry[]; readonly thoughts: readonly MemoryEntry[] }
export const EMPTY_MEMORY: ShortTermMemory;
export function rememberAction(memory: ShortTermMemory, entry: MemoryEntry): ShortTermMemory;   // keeps the last DIALS.memory.shortTermActions
export function rememberThought(memory: ShortTermMemory, entry: MemoryEntry): ShortTermMemory;  // keeps the last DIALS.memory.shortTermThoughts
```

- [x] **Step 1:** Tests:
  - After 12 remembered actions only the last 10 are kept, oldest first.
  - After 55 thoughts, the last 50 are kept.
  - The input memory is unchanged.
- [x] **Step 2:** Run `npx vitest run packages/agents/src/memory`. Expected: FAIL.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run the same command. Expected: PASS.
- [x] **Step 5:** Commit: `Add Mando's short-term memory`.

### Task 5: Mando's view and his options

**Files:** Create `packages/agents/src/perception/mando-view.ts` and its test.

**Interfaces (Produces):**
```ts
export interface Option { readonly action: MandoActionName; readonly minutes: Range }  // min = max for fixed lengths
export function availableOptions(world: WorldState): readonly Option[];  // actions checkAction allows now (range actions checked at their minimum)
export function describeMandoView(world: WorldState, memory: ShortTermMemory, lastRejection: string | null, display: NeedsDisplay): string;
```

The view has these sections, in this order:
1. `## Now`: Sydney time label, location, coins, rent amount and hours until it's due, and "groggy" when it applies.
2. `## How you feel`: the needs lines and confidence.
3. `## Around you`: mess, fridge meals, where the controller and phone are, followers, and unposted videos.
4. `## What you did recently` and `## What you thought recently`: memory lines with time labels, or "nothing yet".
5. `## Your last choice didn't work`: only when there's a rejection.
6. `## What you can do now`: one line per option, like `workShift (240 min)` or `sleep (choose 360 to 540 min)`.

- [x] **Step 1:** Tests:
  - Fresh-world options include `workShift` and exclude `postContent`; with the controller hidden they exclude `gamingMarathon`.
  - The view contains each section heading.
  - With words, the view contains no needs as numbers (no "60/100").
  - The view never contains "fortune", "luck" or "points", even when fortune is 0.1.
  - A rejection appears under its heading.
  - Sleep is shown with its range.
- [x] **Step 2:** Run `npx vitest run packages/agents/src/perception`. Expected: FAIL.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Build Mando's view of the world`.

### Task 6: Prompt and response parsing

**Files:** Create `packages/agents/src/prompt/response-format.ts`, `build-prompt.ts`, `load-prompt.ts`, `packages/agents/src/response/parse-response.ts`, and tests for `build-prompt` and `parse-response`.

**Interfaces (Produces):**
```ts
export const RESPONSE_FORMAT: string;  // explains the JSON: thought (private), speech ("" if nothing), action ({ action, minutes? } or null)
export interface Prompt { readonly system: string; readonly user: string }
export function buildMandoPrompt(identity: string, view: string): Prompt;  // system = identity + "\n\n" + RESPONSE_FORMAT; user = view
export function loadPrompt(name: "mando", promptsDir?: string): string;     // reads <repo>/prompts/mando.md; throws "Write prompts/mando.md first" if missing
export type ParseResult = { readonly ok: true; readonly response: MandoResponse } | { readonly ok: false; readonly reason: string };
export function parseMandoResponse(text: string): ParseResult;
```

`parseMandoResponse` strips a surrounding ```` ```json ```` fence and surrounding whitespace, then parses the JSON and validates it with `mandoResponseSchema`. The reason is the JSON error or `z.prettifyError`. It never throws.

- [x] **Step 1:** Tests:
  - The system message starts with the identity and contains the response format; the user message is the view.
  - `loadPrompt` from a temporary folder returns the file's text, and throws the "Write prompts/mando.md first" message when the file is missing.
  - Parsing a valid response is ok, with and without fences.
  - Not-JSON, `[]`, an unknown action and `minutes: "480"` all fail with a non-empty reason.
- [x] **Step 2:** Run `npx vitest run packages/agents/src/prompt packages/agents/src/response`. Expected: FAIL.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Build Mando's prompt and validate his responses`.

### Task 7: The AI client

**Files:** Create `packages/agents/src/config/model.ts`, `packages/agents/src/ai/client.ts` and its test, and a root `.env.example`.

**Interfaces (Produces):**
```ts
export const MODEL_SETTINGS = {
  baseUrl: "https://openrouter.ai/api/v1",
  model: "deepseek/deepseek-v4.1-flash",
  apiKeyEnv: "OPENROUTER_API_KEY",
  reasoningEffort: "low",
  // OpenRouter routing: only zero-data-retention hosts, none that train on data, not DeepSeek's own API.
  provider: { zdr: true, data_collection: "deny", ignore: ["deepseek"] },
} as const;
export interface ChatClient { complete(prompt: Prompt): Promise<string> }
export function createOpenRouterClient(apiKey: string, fetchFn?: typeof fetch): ChatClient;
```

The client sends one POST to `${baseUrl}/chat/completions` with:
- `{ model, messages: [system, user], response_format: { type: "json_object" }, reasoning: { effort }, provider }`;
- the header `Authorization: Bearer <key>`.

It returns `choices[0].message.content`. If the HTTP status isn't 2xx, or the content is empty, it throws `AI request failed: <status> <first 200 chars of body>`. The error message never includes the key.

- [x] **Step 1:** Tests with a fake `fetch` that records the request:
  - The URL, model, both messages, `response_format`, `reasoning.effort` and `provider.zdr === true` are all sent.
  - The bearer header is set.
  - It returns the content.
  - A 500 response throws, and the message doesn't contain the key.
  - An empty `choices` list throws.
- [x] **Step 2:** Run `npx vitest run packages/agents/src/ai`. Expected: FAIL.
- [x] **Step 3:** Implement. `.env.example` contains `OPENROUTER_API_KEY=` and a comment.
- [x] **Step 4:** Run the same command. Expected: PASS.
- [x] **Step 5:** Commit: `Add the OpenRouter client`.

### Task 8: The brain loop

**Files:** Create `packages/agents/src/brain/triggers.ts`, `mando-turn.ts`, `run-day.ts` and their tests. Update `packages/agents/src/index.ts`.

**Interfaces (Produces):**
```ts
// triggers.ts. Returns why Mando should think now, or null.
export function thinkingTrigger(before: WorldState, after: WorldState, events: readonly WorldEvent[], lastThoughtAt: EpochMs | null): string | null;
// mando-turn.ts
export interface MandoMind { readonly memory: ShortTermMemory; readonly lastThoughtAt: EpochMs | null; readonly lastRejection: string | null }
export const NEW_MIND: MandoMind;
export interface TurnRecord {
  readonly at: EpochMs; readonly trigger: string;
  readonly thought: string | null; readonly speech: string | null; readonly action: ActionRequest | null;
  readonly outcome: "started" | "idle" | "rejected" | "invalid" | "failed"; readonly reason: string | null;
}
export async function mandoTurn(world: WorldState, mind: MandoMind, client: ChatClient, identity: string, trigger: string, display?: NeedsDisplay):
  Promise<{ world: WorldState; mind: MandoMind; record: TurnRecord }>;
// run-day.ts
export interface RunOptions { readonly minutes: number; readonly client: ChatClient; readonly identity: string; readonly random?: () => number;
  readonly onTurn?: (r: TurnRecord) => void; readonly onEvent?: (e: WorldEvent, world: WorldState) => void }
export async function runMando(world: WorldState, options: RunOptions): Promise<{ world: WorldState; mind: MandoMind; turns: number }>;
```

Trigger rules:
- Only when idle (`activity === null`). He can't act during an action, so thinking then would be wasted (brain-loop.md says never during big actions or sleep, and small actions can't be interrupted either).
- When idle, think if any `actionFinished` happened this tick ("finished <action>").
- Or if any feeling's word changed between `before` and `after` ("now feels <word>"): needs, mess or confidence.
- Or if `lastThoughtAt` is null, or at least `DIALS.thinking.heartbeatMinutes` ago ("heartbeat").

`mandoTurn` steps:
1. Build the view and the prompt, and call the client. If the client throws, the outcome is "failed" with the reason, the world is unchanged, and `lastThoughtAt` is set so the heartbeat waits.
2. Parse the reply. If it's invalid, the outcome is "invalid", and the reason goes into `lastRejection`.
3. Remember the thought.
4. Act:
   - If the action is null, the outcome is "idle".
   - If `startAction` says no, the outcome is "rejected", and the reason goes into `lastRejection`.
   - Otherwise the outcome is "started": remember the action and clear `lastRejection`.

`runMando` runs a turn at the start, then ticks for `minutes` game minutes. After each tick it records finished actions and post results in memory, checks the trigger, and awaits a turn when there is one.

- [x] **Step 1:** Tests, with a fake client that returns queued replies and counts calls:
  - **Triggers:**
    - Null while asleep or during a shift, even with a heartbeat due.
    - "finished shower" after a shower ends.
    - "now feels hungry" when hunger crosses 40.
    - "heartbeat" after 15 idle minutes, and null after 10.
  - **Turns:**
    - A valid reply starts the action and remembers the thought.
    - Gaming with the controller hidden is rejected, and the next prompt contains the reason.
    - Garbled text is "invalid" and the world is unchanged.
    - A throwing client is "failed" and doesn't throw.
    - A reply with `action: null` is "idle".
  - **Run:**
    - A run over 8 hours where every reply is "sleep 480" calls the client once at the start and once after waking, so twice in total.
- [x] **Step 2:** Run `npx vitest run packages/agents/src/brain`. Expected: FAIL.
- [x] **Step 3:** Implement.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Add Mando's brain loop`.

### Task 9: Running Mando

**Files:** Create `packages/agents/src/run/run-mando.ts`. Modify the root `package.json` (`"mando": "tsx packages/agents/src/run/run-mando.ts"`), `README.md` and `docs/design/brain-loop.md` (the "think only when idle" rule).

Behaviour:
- `--show-prompt`: prints the system and user messages for a fresh world and exits. If `prompts/mando.md` is missing, use a placeholder identity and say so. No key is needed.
- Otherwise:
  - Load `.env` if it exists (`process.loadEnvFile`).
  - Require `OPENROUTER_API_KEY` and `prompts/mando.md`, each with a clear message if missing.
  - Run `--hours N` game hours (default 24) from Wednesday 07:00 Sydney time.
  - Print each turn: time, trigger, `(thinks)`, `says:`, and the action and outcome. Print each event as in the sim demo.

- [x] **Step 1:** Write the script.
- [x] **Step 2:** Run `npm run mando -- --show-prompt`. Expected: the placeholder notice, a system message ending with the response format, and a user message with every section.
- [x] **Step 3:** Run `npm run mando` with no key. Expected: a clear message naming `OPENROUTER_API_KEY` and `.env.example`, and exit code 1.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [x] **Step 5:** Commit: `Add npm run mando`.

### Finish

- [x] Update `docs/progress.md` and `docs/decisions.md` (OpenRouter with zero data retention; think only when idle; any finished action triggers thinking; response format in code, identity in `prompts/`; feelings words in code for now).
- [x] Final review, fixes, and a fresh run of `npm test` and `npm run typecheck`.
- [x] Commit: `Update progress for step 3`. Stop for the author's review.
