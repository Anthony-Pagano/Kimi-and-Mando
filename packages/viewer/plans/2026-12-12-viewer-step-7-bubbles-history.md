# Viewer step 7: bubbles and history

**Goal:**
- Speech and thought bubbles above Mando and Kimi.
- Clicking a character (or one of their bubbles) opens a scrollable history of their thoughts, speech and actions, so a new visitor can catch up.

**Branch:** `viewer-step-7-bubbles-history`, from `main`.

## Decisions (made with the reviewer overnight; recorded in `docs/decisions.md`)

- **Bubbles are HTML, pinned over the 3D scene.**
  - three.js's free `CSS2DRenderer` keeps each bubble over the character's head every frame.
  - HTML text is sharp at any zoom, can be styled with CSS, can be clicked, and wraps long lines by itself.
- **AI text is only ever put in as plain text** (`textContent`), never as HTML. A line containing `<script>` shows as typed and never runs.
- **What a bubble shows:** each character's latest turn.
  - A **thought bubble** shows the thought: cloud-shaped, italic, with two small trailing puffs.
  - A **speech bubble** shows the speech: a rounded box with a rounded tail.
  - Speech that was **written** (Kimi's note, plan or content idea) shows as a note: a dashed edge and a ✎.
  - Speech that went **unheard** shows faded, marked "(unheard)".
  - A **rejected** turn shows its thought only; nothing was said.
  - Mando's bubbles are warm coral; Kimi's are blue and purple. Every colour and size is in the config.
- **How long bubbles stay:** a reading time from the length of the text, clamped between a minimum and a maximum (config). After that, the bubble shrinks to a small "…" puff that can still be clicked for the history.
  - The two bubbles of one turn stack: the thought on top, the speech nearest the head, with room between for the thought's trailing puffs.
  - Mando's bubbles go up-left of his head and Kimi's up-right of her, so they don't cover each other.
  - While Mando is away, his bubbles hide with him.
- **History:**
  - A panel slides in from the right. It has tabs Mando | Kimi | Both, and opens on whoever was clicked.
  - Oldest entries are at the top and new ones at the bottom. It follows new entries unless the visitor has scrolled up to read.
  - Each turn shows the time (Sydney), the thought, the speech with what became of it, and the action, with the world's reason if it was refused.
  - Weekly reflections (a new log kind from the world server: each agent's private look back at the week, written at the rent deadline) show in that character's tab as "Week n, looking back". They get no bubble.
  - World events show in every tab as small grey lines (rent paid, a found item, a posted video). An event kind the viewer doesn't know yet shows as its plain name and never breaks the page.
  - Escape or ✕ closes it.
- **One rule for "is this new":** a history store keeps every entry it has seen, keyed by its content, up to a limit (config).
  - Only entries it hasn't seen before trigger bubbles or Kimi's attention, so a re-sent update never replays old lines.
  - A late visitor's backlog (from the world server, later) goes into the history without popping bubbles.
- **Clicking a character:** a click (not a drag, which turns the camera) is cast as a ray into the scene. If it hits a piece of Mando or Kimi, their history opens.

## Files

- `src/config/visuals.ts`: `bubbles` (colours, sizes, offsets, reading times) and `history` (limit, panel width, time zone, labels).
- `src/ui/history-store.ts`: `createHistoryStore(limit)` with `add(entries) → new entries`, `addBacklog(entries)`, `entries(who)`, and `subscribe`.
- `src/ui/describe.ts`: pure text for a turn or event (labels, times, humanised action names).
- `src/ui/bubbles.ts`: `createBubbles(director, visuals)` with `show(entries)`, `tick(seconds)` and `onClick(who)`.
- `src/ui/history-panel.ts`: `createHistoryPanel(store, visuals)` with `open(who)` and `close()`.
- `src/ui/pick.ts`: click-not-drag detection and raycasting to a character.
- `src/ui/follow-world.ts`: each update goes through the history; only new entries reach the director and the bubbles.
- `src/ui/theme.ts`: the config's colours and sizes as CSS variables.
- `src/ui/ui.css`, using CSS variables set from the config.
- `src/main.ts`: the CSS2D renderer layer, the store, bubbles, panel and picking.
- `src/characters/director.ts`: unchanged; it's given only new entries, so Kimi's attention never replays.
- `src/data/feed.ts`: the reflection log kind.

## Tasks

- [x] Store: dedupes, limits, filters by who, and keeps the backlog out of "new".
- [x] Describe: every event kind, unknown ones, rejected turns, written and unheard speech, Sydney time.
- [x] Bubbles (DOM tests with happy-dom, a free test-only package):
  - text is set as plain text;
  - shapes and colours per character and kind;
  - reading time, then the "…" puff;
  - hidden while Mando is away;
  - clicks call `onClick`.
- [x] Panel (DOM tests):
  - tabs, order, follows new entries unless scrolled up;
  - the reason is shown;
  - Escape closes it.
- [x] Picking: click versus drag, and a ray hit on a character.
- [x] Hook up: screenshots, checks, review, merge.
