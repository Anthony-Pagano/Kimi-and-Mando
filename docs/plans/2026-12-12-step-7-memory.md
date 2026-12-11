# Step 7: Memory and Relationships Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow `docs/workflow.md` and `docs/plans/autonomous-run.md`.

**Goal:** the past stays with them.
- Big moments (shifts, rent, evictions, fights, being caught) go into a long-term memory that never fades.
- At the end of every week each agent writes a 2 to 3 sentence reflection, kept for good.
- A lie Mando uncovers becomes its own memory.

**Architecture:** all of it lives in `packages/agents`, because memory belongs to the minds, not the world. A new `memory/long-term.ts` holds pure functions on plain data, so step 8 can save it to disk. `runBoth` adds to each mind's long-term memory from what that mind experienced, and calls a weekly reflection at the rent deadline. The sim needs no changes.

**Spec:**
- `docs/design/memory.md`;
- `docs/design/needs-and-actions.md` ("Trust and resentment are memories", "Catching her", hidden items);
- `docs/design/brain-loop.md` (privacy).

## Global Constraints

- One agent's thoughts and reflections never reach the other agent's prompt. The privacy test grows to cover reflections and long-term memory.
- Mando never sees luck, fortune, points, costs or that an item was hidden (until he works it out).
- Every number goes in `DIALS` (`memory.*`) and `dials.md`.
- New prompt text goes only in the new `prompts/reflection-mando.md` and `prompts/reflection-kimi.md`. Each starts with "DRAFT: written while the author was away" and is listed in `prompt-suggestions.md`. `prompts/mando.md` and `prompts/kimi.md` already have `{{long_term_memories}}` and stay untouched.
- The tests make no AI calls.

## Rulings (provisional: made while the author was away)

1. **Big moments, in each one's own words:**
   - For Mando:
     - finishing a big action, except sleep (it happens every night and says nothing);
     - a viral post;
     - rent paid;
     - eviction;
     - working out that Kimi hid something;
     - an uncovered lie;
     - a guilt trip or his past failures that he heard (quoted).
   - For Kimi:
     - his big actions finishing, except sleep;
     - his viral posts;
     - rent paid;
     - eviction;
     - her own guilt trips and past-failure talks that he heard (quoted).

   `dials.ts` already says big actions "go into long-term memory"; sleep is the one exception.
2. **Kimi isn't told he caught her.** The sim knows he worked it out, but that's his conclusion. She learns it only if he says so. Telling her would leak his mind.
3. **A lie is what she said when he asked.**
   - While an item she hid is missing, the first time his speech names it ("controller", "phone") counts as asking.
   - Her next line that he hears is her answer.
   - If he later works out she hid it, his long-term memory gets: `When you asked about the controller, Kimi told you: "...". She'd hidden it herself.`
   - Code never judges whether it was a lie; Mando reads her words and decides.
   - If he never asked, or she never answered, it's only "worked out Kimi hid it".
4. **Reflections happen at the rent deadline.** On the tick with `rentPaid` or `evicted`, each agent makes one reflection call, before their normal turn. It is for the week that just ended, numbered from 1.
   - The prompt holds only that agent's own short-term and long-term memory, and how the week ended.
   - The reply is JSON `{ "reflection": "..." }`, from 1 to `memory.reflectionMaxChars` (600) characters.
   - A failed or invalid reply means no reflection that week. The log says so, and the run carries on.
5. **What `{{long_term_memories}}` shows:** the last `memory.reflectionsShown` (8) reflections, then the last `memory.longTermShown` (15) big moments, each with a date. Everything is kept in the mind; only the prompt is capped. Nothing is ever dropped, so evictions from weeks ago can still be thrown back.
6. **Memories survive evictions.** Minds live outside the world state, so a reset can't touch them. A test pins this.
7. **The audience sees reflections.** The protocol gains a third `LogEntry` kind, `{ kind: "reflection", reflection: { who, at, week, text } }`. It's additive, so `PROTOCOL_VERSION` stays 1, and the viewer session is told.
8. **Scoring Kimi's mood over time (the experiment) is not in this step.** The optional `mood` field and the logs make it possible later.

## Review Focus

1. A reflection call that fails or returns junk must not stop the run or leave half a memory.
2. Two hidden items at once, asked about in one line; an item found by chance before he asks.
3. An eviction mid-search: the items come back without an `itemFound` event, so the lie watch must drop them.
4. The long-term section must stay readable after many weeks: the cap and the order (oldest first).
5. Privacy across reflections: Kimi's reflection quoting her own thoughts must never reach Mando.

## Tasks

### Task 1 (done): Long-term memory and big moments
**Files:** create `packages/agents/src/memory/long-term.ts` (+ test); modify `brain/mando-turn.ts`, `brain/kimi-turn.ts` (minds gain `longTerm`), `brain/run-both.ts`, `perception/common.ts`, `perception/mando-view.ts`, `perception/kimi-view.ts`; dials `memory.longTermShown`.
- `interface LongTermMemory { events: readonly MemoryEntry[]; reflections: readonly Reflection[] }` and `interface Reflection { week: number; at: EpochMs; text: string }`; `EMPTY_LONG_TERM`.
- `rememberBig(memory, entry)`, `rememberReflection(memory, reflection)`, `longTermText(memory): string` (`- nothing yet` when empty).
- `bigMomentForMando(event, world): string | null` and `bigMomentForKimi(event): string | null`, by ruling 1. Quoted guilt trips come from `runBoth`, where the spoken words are known.
- Tests:
  - each big moment for each agent; sleep is not one;
  - his catching her isn't in hers;
  - `longTermText` caps and orders;
  - a 2-week scripted `runBoth` where an eviction keeps both long-term memories;
  - the privacy test extended with marked thoughts in long-term memory.

### Task 2 (done): Lies uncovered
**Files:** create `packages/agents/src/memory/lie-watch.ts` (+ test); modify `brain/run-both.ts`.
- `LieWatch` (plain data, per item: `asked`, `answer`), `watchHiding(watch, item)`, `heardMando(watch, speech)`, `heardKimi(watch, speech)`, `itemBack(watch, item)`, `uncovered(watch, item): string | null`, `dropReturned(watch, world)`.
- Tests:
  - asked, then answered, then caught gives the quoted memory;
  - never asked gives nothing;
  - found by chance before asking gives nothing;
  - two items in one line;
  - an eviction drops the watch;
  - a scripted `runBoth`: Kimi hides the controller, he asks, she answers, he searches and catches her (a seeded find), and his next prompt shows the quote.

### Task 3 (done): Weekly reflections
**Files:** create `prompts/reflection-mando.md` and `prompts/reflection-kimi.md` (DRAFT), `packages/agents/src/brain/reflect.ts` (+ test); modify `shared/src/agent-response.ts` (`reflectionSchema`), `prompt/prompt-file.ts` (`REFLECTION_PLACEHOLDERS`: `week`, `how_it_ended`, `recent_memories`, `long_term_memories`), `brain/run-both.ts` (`onReflection`), `shared/src/protocol.ts` and `protocol/feed.ts` (the new log kind), `run/run-live.ts` and `run/run-summary.ts` (log and count reflections), the protocol samples; dials `memory.reflectionsShown` and `memory.reflectionMaxChars`.
- `reflect(who, mind, client, promptFile, week, howItEnded): Promise<{ mind, record: ReflectionRecord }>`.
- Tests:
  - a valid reply is saved;
  - junk, over-long or failed replies save nothing and say why;
  - each reflection prompt holds only its own memory (marked thoughts);
  - the next normal prompt shows it under "From before";
  - a scripted rent day makes exactly two reflection calls;
  - the feed carries a reflection entry;
  - the samples are regenerated.

### Task 4: Live check, docs, review
- [ ] A live 2-week run (if the budget allows): check that week 1's reflection shows in week 2's prompts and shapes what they say, and that no rule breaks.
- [x] `progress.md`, `decisions.md` (the rulings above), `memory.md`, `dials.md`, `server-protocol.md`, `prompt-suggestions.md`.
- [ ] Tell the viewer session about the reflection log entry.
- [ ] A fresh review, fixes, and a merge if it says go.
