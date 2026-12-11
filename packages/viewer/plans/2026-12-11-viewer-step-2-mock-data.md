# Viewer step 2: mock data

**Goal:** a mock source that sends world states and events matching the shared types (characters moving between rooms, thoughts, speech, actions), so the viewer works without the backend, and is easy to swap for a real connection later.

**Branch:** `viewer-step-2-mock-data`, from `main`.

## Approach

- **One message shape for every source** (`src/data/feed.ts`). A `WorldUpdate` is what the simulation's tick produces, plus what the agents thought and said:
  - `state: WorldState` (shared),
  - `events: WorldEvent[]` (shared),
  - `minds: Mind[]`, where a `Mind` is `{ who: "mando", at, response: MandoResponse }` or `{ who: "kimi", at, response: KimiResponse }` (shared responses, viewer-only wrapper; see `docs/decisions.md`, Viewer).
- **`WorldSource`** is the interface the rest of the viewer uses: `subscribe(listener)`, `start()`, `stop()`. The mock implements it now; a WebSocket source to the world server implements it later, and nothing else changes.
- **The mock plays back a script; it doesn't simulate.** `src/data/mock-script.ts` is a hand-written day: at each clock time, Mando starts an action in a room, or Kimi does something, each with a thought and speech. Needs, coins and points don't change. The only bookkeeping is finishing an action when its time is up (the script says where he ends up, like the living area after a shift).
- The day loops: after the last beat, the next day starts with the same script, 24 hours later.
- Pacing comes from `VISUALS.mock`: real seconds between beats, and the first day's date (Sydney time).

## Tasks

- [x] **Feed types:** `src/data/feed.ts`: `Mind`, `WorldUpdate`, `WorldSource`.
- [x] **Script:** `src/data/mock-script.ts`: `MOCK_START_STATE` (a `WorldState` from the design's starting values, asleep in the bedroom) and `MOCK_DAY: Beat[]`.
  - Tests (`mock-script.test.ts`): every thought and speech passes the shared Zod schemas (`mandoResponseSchema`, `kimiResponseSchema`); beats are in time order within the day; Mando's actions never overlap; the day ends with him asleep until the time the next day's script expects.
- [x] **Player:** `src/data/mock-source.ts`: `createMockSource(options): WorldSource`.
  - Tests (`mock-source.test.ts`, fake timers): the first update is the start state; each beat arrives after the configured real delay with the beat's game time; a started action shows in the state and as an `actionStarted` event, with Mando's thought; an action finishes with `actionFinished` once its time is up and he moves to the script's end room; Kimi's actions carry her words in the event and her activity; `wait` sends only her thought; the day loops 24 hours later; time never goes backwards; `stop()` and unsubscribing stop updates.
- [x] **Hook up:** `main.ts` starts the mock and logs each update to the browser console (bubbles and characters come in later steps).
- [x] Check `npm test`, `npm run typecheck`, the build, then review.
