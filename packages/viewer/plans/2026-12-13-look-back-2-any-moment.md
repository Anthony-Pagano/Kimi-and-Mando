# Looking back, part 2: the page can show any past moment. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The page can jump to any moment of the last game day, and back to now, as if it had just been opened there.

**Architecture:** A recorder wraps the live or made-up source and is a `WorldSource` itself. Live, it passes updates on and keeps them; looking back, it keeps them and sends the chosen moment instead, marked `jump`. Whatever on the page has a memory (the characters, bubbles, light, sign, numbers) starts over on a `jump`.

**Tech Stack:** TypeScript, three.js, Vitest.

**Spec:** `docs/plans/2026-12-12-look-back-design.md`, section 2. The slider that uses this is part 3.

## Global constraints

- Work only in `packages/viewer`, with the shared types unchanged.
- Every tunable value is in `src/config/visuals.ts`.
- The viewer decides nothing about the world, and sends nothing new to the server.
- Without a jump, nothing on the page behaves differently. Existing tests stay as they are.
- The machine is shared: run only the tests a change touches, at low priority, with one worker.

## Review focus

- A live update or a dropped connection while looking back: the past stays on screen and the update is kept. Task 1.
- A new game while looking back: the recorder starts over and goes live. Task 1.
- A jump in the middle of something (walking, taking in news, undressed in the shower, a line waiting to be said): nothing of it is left after the jump. Tasks 2 and 3.
- Going from past to past, backwards and forwards within one action: the shown time is the moment's own. Task 2.
- "Back to live" a few minutes after the last update: the shown time is now, not the time of that update. Task 1.

---

### Task 1: The recorder

**Files:** create `src/data/look-back.ts` and its test; modify `src/data/feed.ts`, `live-source.ts`, `display-clock.ts`, `src/ui/history-store.ts` (its `timeOf` moves to `feed.ts`), `src/config/visuals.ts`, and their tests.

**Interfaces, produced:**
- In `WorldUpdate`:
  - `past?: readonly PastMoment[]`: only with `backlog`, the world at every step before, from the server's `hello`.
  - `jump?: Jump`, where `type Jump = { readonly to: "past"; readonly turn: Mind | null } | { readonly to: "now" }`. `turn` is the one whose words stay up.
  - `ago?: number`: real milliseconds since the world was like this. The display clock counts them.
- `createLookBack(source: WorldSource, options: { hours: number; historyLimit: number; realNow?: () => number }): LookBack`.
- `LookBack extends WorldSource` with `moments: readonly Moment[]` (`{ state, clock? }`, oldest first), `history: readonly LogEntry[]`, `at: EpochMs | null` (null: live), `goTo(time: EpochMs, turn?: Mind): void`, `goLive(): void`, `watch(listener: () => void): () => void`.
- `VISUALS.lookBack.hours = 24`.

**Behaviour the tests pin:**
- [x] Live, every update goes through as the same object.
- [x] `goTo(t)` sends the last moment at or before `t` (the first one if `t` is earlier), with `jump: { to: "past", turn }`, the history up to it as `backlog`, the needs before it as `needsBefore`, an empty `log` and `pace: 0`. Without a `turn`, it's the latest one with an answer by then.
- [x] Looking back, updates aren't sent but are kept; `goLive()` sends the newest world with `jump: { to: "now" }`, the whole history, its `pace` and `until`, and `ago`.
- [x] Moments older than `hours` go, counted from the newest. One more at the same time replaces the last (a speed change).
- [x] An update from before the last moment is a new game: it starts over, and goes live if looking back.
- [x] A `hello` while looking back replaces what's kept; the page stays if its moment is still there, and goes live if not.
- [x] Commit: "Keep the last game day on the page, and send any moment of it"

### Task 2: The characters start over

**Files:** modify `src/characters/director.ts`, `kimi-flight.ts`, `mando-animator.ts`, `mando-gaze.ts`, `props.ts`, `src/scene/particles.ts`, `src/config/visuals.ts`; test `src/characters/director-jump.test.ts`.

**Interfaces, produced:** `startOver(): void` on the flight, the animator, the gaze, the held props and the particles. `Director.apply` does it all for an update with `jump`, then moves everything on by `VISUALS.lookBack.settles = { seconds: 3, steps: 30 }` with game time standing still, so lights, doors and blends are where they'd be.

**Behaviour the tests pin:** after a jump, what shows is what a new director shows given the same update and the same seconds: both positions and facings, his clip, height and clothes, everything visible in the room, on him and with her, and the shown time. Jumped from: walking to the couch; showering; searching, just as he finds something; away on a shift; another moment of the same action, earlier and later.
- [x] Nothing bursts, nobody greets, and she's listening to nobody.
- [x] Commit: "A jump puts both of them straight in their places"

### Task 3: The rest of the page starts over

**Files:** modify `src/ui/bubbles.ts`, `follow-world.ts`, `top-display.ts`, `src/scene/daylight.ts`, `neon-sign.ts`, `src/main.ts`, and their tests.

**Behaviour the tests pin:**
- [x] Bubbles: a jump clears everything, also what was waiting. To the past, the turn's thought and line show together and stay, and nobody hears them. To now, nothing shows until the next turn.
- [x] The numbers change without a change floating off, and the graphs' right edge says "then" instead of "now" in the past.
- [x] `Daylight.startOver()` and `NeonSign.startOver()`: the next time shows at once, without gliding or flickering.
- [x] `main.ts` puts the recorder between the source and everything that follows it. The speed buttons stay with the live source.
- [x] Commit: "Bubbles, numbers, light and sign start over on a jump"

### Task 4: The made-up day has a yesterday

**Files:** modify `src/data/mock-source.ts` and its test.

- [x] `MockSourceOptions.dayBefore?: boolean`: it plays the whole day before first, so the first update's `past` and `backlog` reach back over it. `createMadeUpDay` asks for it. The opening state is the same as without it.
- [x] Commit: "The made-up day has the day before it to look back at"

### Task 5: Docs and checks

- [x] `docs/decisions.md`, `docs/progress.md`; the tests this reaches, the types, one review.
