# Looking back, part 3: the slider. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A visitor can slide or step back through the last game day, sees which moment they're at, and gets back to live with one click.

**Architecture:** `stopsOf` turns the recorder's moments into a list of stops: every action that started, rent paid and evictions. `createLookBackBar` shows them on a standard range input and only calls the recorder's `goTo` and `goLive`. The page follows the recorder already (part 2).

**Tech Stack:** TypeScript, DOM and CSS, Vitest with happy-dom or jsdom (whatever `ui` tests use).

**Spec:** `docs/plans/2026-12-12-look-back-design.md`, section 3.

## Global constraints

- Work only in `packages/viewer`, with the shared types unchanged. Sizes and colours are in `src/config/visuals.ts`, handed to `ui.css` by `theme.ts`.
- The page opens on now. Nobody is sent back unless they ask.
- The past is never shown without saying so: "Looking back" and "Back to live" are there the whole time.
- It covers neither the bubbles, the who's-who card and button, the "Closer" and "History" buttons, the display along the top, nor the open history.
- Times read as everywhere else on the page: "Sat 18:40", in the apartment's time zone.

## Review focus

- A live update while the visitor drags or looks back: the track grows, the thumb stays at their moment, and nothing takes the focus away. Task 2.
- The day before has only just begun to be kept (a new server): the track covers what there is and says how far that goes; with one moment only, the slider is off. Task 2.
- Two stops in the same 5-minute step: ▶ goes through both, each with its own words. Tasks 1 and 2.
- A new game, or the connection dropping: the bar follows the recorder. Task 2.
- Arrow keys on the slider, a screen reader, and a thumb on a phone. Tasks 2 and 3.

---

### Task 1: The stops

**Files:** create `src/ui/stops.ts` and `stops.test.ts`.

**Interfaces, produced:**
- `interface Stop { readonly at: EpochMs; readonly kind: "mando" | "kimi" | "rent" | "evicted"; readonly words: string; readonly turn: Mind | null }`.
- `stopsOf(moments: readonly Moment[]): Stop[]`, oldest first. `at` is the moment's time, so `goTo(stop.at, stop.turn)` lands on the world with that action on.
- `doingWords(state: WorldState): string`: what's going on at a moment between stops.

**Behaviour the tests pin:**
- [x] Every turn that went ahead gives a stop, with that turn, in the order they happened: "Mando is cooking", "Kimi is tidying up". Not from the `actionStarted` events: the server sends none for what they choose themselves, only the made-up day does. Every action of both has words (a record over the action names, so a new action doesn't compile without).
- [x] Moving out is no turn of his, so there the `actionStarted` event gives the stop, with no turn.
- [x] Kimi choosing to wait is no stop: nothing happened.
- [x] `rentPaid`: "Mando paid the rent". `evicted`: "Mando was evicted". No other event is a stop, nor is a refused turn.
- [x] Commit: "The stops of the last game day: what started, the rent and an eviction"

### Task 2: The bar

**Files:** create `src/ui/look-back-bar.ts` and its test.

**Interfaces:**
- Consumes `LookBack` (`moments`, `at`, `goTo`, `goLive`, `watch`), `stopsOf`.
- Produces `createLookBackBar(lookBack: LookBack, visuals: Visuals): { readonly element: HTMLElement }`.

**Behaviour the tests pin:**
- [x] Live: the thumb is at the right end, the caption is hidden, "Back to live" is hidden, and ▶ is off.
- [x] The range input has one step for each moment kept, oldest first, so the arrow keys always land on one (from the server that's every 5 game minutes). Moving it calls `goTo`; all the way to the right calls `goLive`.
- [x] ◀ goes to the last stop before where the visitor is, ▶ to the next; past the last one, ▶ goes live. Stops at the same time are gone through one by one.
- [x] Looking back, the caption says "Looking back · Sat 18:40 · Mando is cooking · “She's going to love this”"; the words are the stop's turn's, its line if it has one, else its thought. Between stops, it says what he's doing then.
- [x] `aria-valuetext` is the time and what's going on, or "Now".
- [x] One mark per stop, in its kind's colour, where it is on the track. Marks are only drawn again once they change.
- [x] The left end says "24 h ago", or the oldest moment's time while there's less than a day. With one moment only, all of it is off and it says it fills in as you watch.
- [x] The caption and "Back to live" have a row of their own over the slider, so the track never changes size. After "Back to live" the slider has the focus, not a button that's gone.
- [x] Commit: "A slider back through the last game day, with a stop for everything they did"

### Task 3: On the page

**Files:** modify `src/main.ts`, `src/ui/theme.ts`, `src/ui/ui.css`, `src/config/visuals.ts`; their tests.

- On a window wider than it's tall, the bar is at the bottom, between the corner buttons. The open who's-who card and the open history push its ends in; where that leaves too little, it steps aside like the buttons do.
- On a window taller than it's wide, it has a row of its own along the bottom, and the corner buttons, the who's-who card and the line behind the scenes go up by its height.
- The caption sits right on top of the bar.
- [x] Tests: it's on the page, after the history panel in the document; the theme hands over its sizes.
- [x] By eye, live and looking back, with the who's-who card and the history open and closed: 390×844, 844×390, 820×1180, 1440×900.
- [x] Commit: "The slider has its place on the page, on a phone, a tablet and a desktop"

### Task 4: The real server, docs, review

- [x] A run against the scripted server (`--scripted`, its own port and save, no AI): a day at fast-forward, look back, live updates meanwhile, a restart, a new game.
- [x] `docs/design/viewer.md`, `docs/decisions.md`, `docs/progress.md`.
- [x] The whole test suite and types, then one fresh review.
