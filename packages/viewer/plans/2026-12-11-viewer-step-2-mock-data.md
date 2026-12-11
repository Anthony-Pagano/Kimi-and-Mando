# Viewer step 2: mock data

**Goal:** a mock source that sends world states and events matching the shared types (characters moving between rooms, thoughts, speech, actions), so the viewer works without the backend, and is easy to swap for a real connection later.

**Branch:** `viewer-step-2-mock-data`, from `main`.

## Approach

- **One message shape for every source** (`src/data/feed.ts`). A `WorldUpdate` is what the simulation's tick produces, plus what the agents thought and said:
  - `state: WorldState` (shared),
  - `log: LogEntry[]`: world events (shared `WorldEvent`) and turns (`Mind`), in the order they happened; a turn comes just before the event its action caused.
  - A `Mind` is `{ who, at, response }` (the shared `MandoResponse` or `KimiResponse`) plus what the world did with it: `outcome` ("started" or "rejected"), `reason`, and `words` ("aloud", "written", "unheard" or null). The viewer shows these as given and never works them out (see `docs/decisions.md`, Viewer).
- **`WorldSource`** is the interface the rest of the viewer uses: `subscribe(listener)`, `start()`, `stop()`. The mock implements it now; a WebSocket source to the world server implements it later, and nothing else changes.
- **The mock plays back a script; it doesn't simulate.** `src/data/mock-script.ts` is a hand-written day: at each clock time, Mando starts an action in a room, or Kimi does something, each with a thought and speech. Needs, coins and points don't change. The only bookkeeping is finishing an action when its time is up (the script says where he ends up, like the living area after a shift).
- The day loops: after the last beat, the next day starts with the same script, 24 hours later.
- Pacing comes from `VISUALS.mock`: real seconds between beats, and the first day's date (Sydney time).

## Tasks

Review (fresh reviewer): FIX FIRST on the first version, because raw speech couldn't say whether words were said aloud, written or unheard, or whether a turn was refused. Fixed with `outcome`, `reason` and `words` on each turn, one ordered log instead of separate event and thought lists, a script checker, the simulation's tie order, and Mando staying put for actions he can do where he is.


- [x] **Feed types:** `src/data/feed.ts`: `Mind`, `WorldUpdate`, `WorldSource`.
- [x] **Script:** `src/data/mock-script.ts`: `mockStartState(midnight)` (a `WorldState` from the design's starting values, asleep in the bedroom), `checkScript(script)` and `MOCK_DAY: Beat[]`.
  - Tests (`mock-script.test.ts`): every thought and speech passes the shared Zod schemas (`mandoResponseSchema`, `kimiResponseSchema`); beats are in time order within the day; Mando's actions never overlap; the day ends with him asleep until the time the next day's script expects.
- [x] **Player:** `src/data/mock-source.ts`: `createMockSource(options): WorldSource`.
  - Tests (`mock-source.test.ts`, fake timers): the first update is the start state; each beat arrives after the configured real delay with the beat's game time; a started action shows in the state and as an `actionStarted` event, with Mando's thought; an action finishes with `actionFinished` once its time is up and he moves to the script's end room; Kimi's actions carry her words in the event and her activity; `wait` sends only her thought; the day loops 24 hours later; time never goes backwards; `stop()` and unsubscribing stop updates.
- [x] **Hook up:** `main.ts` starts the mock and logs each update to the browser console (bubbles and characters come in later steps).
- [x] Check `npm test`, `npm run typecheck`, the build, then review.
