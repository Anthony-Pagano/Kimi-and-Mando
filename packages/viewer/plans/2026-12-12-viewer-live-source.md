# Viewer: the live world server source

**Goal:** the viewer shows the real world from the world server (`packages/server`) instead of the mock: it connects, catches up from the hello's backlog, follows every update, reconnects if the connection drops, and (for the author only) can change the speed. This is the backend's step 8 done bar: "the viewer shows a live fast-forward end to end".

**Branch:** `viewer-live-source`, from `main` (the backend's steps 7 and 8 are on it).

## Decisions (made with the reviewer; recorded in `docs/decisions.md`)

- **The shared protocol types, as they are.** The viewer's turn, reflection and history line are the world's own (`MindEntry`, `ReflectionEntry`, `LogEntry`), not viewer copies. Two things follow:
  - A turn can have no answer (`response: null`, outcome `failed` or `invalid`). It shows no bubble, keeps the mood, and appears in the history as a short faded line saying why.
  - Every turn has a `trigger`; the mock uses "heartbeat".
- **Which source:** the mock by default. `?live` connects to the server at the config's address (`ws://127.0.0.1:8787/`), and `?live=ws://host:port/` to another. So the page still works with no server running.
- **Catching up:** the hello's backlog replaces the history: the server's history is the truth, and on a reconnect it covers what was missed. The backlog shows no bubbles and catches Kimi's attention with nothing; it only sets each character's latest mood. Updates before the hello are ignored.
- **Reconnecting:** when the connection drops, it tries again every few seconds (config) until it's back, and a small "Reconnecting…" note shows meanwhile. A server speaking another protocol version isn't retried; the console says why.
- **Speed buttons only for the author:** any viewer can send `setSpeed`, so the buttons (paused, real time, fast-forward) only show with `?controls`. Visitors just watch.
- **Messages are checked before use:** a message that isn't JSON or lacks its parts is skipped with a console warning, so a bad message can't stop the page.

## Files

- `src/data/feed.ts`: the shared turn types; `WorldUpdate` gains the optional `clock` and `backlog`.
- `src/data/live-source.ts`: the WebSocket source (connect, read, reconnect, setSpeed, connection status).
- `src/ui/follow-world.ts`: a backlog replaces the history and catches up the moods.
- `src/ui/history-store.ts`: `restart(entries)` in place of `addBacklog`.
- `src/characters/director.ts`: `catchUp(entries)` (moods only), and nothing for Mando before the first update.
- `src/ui/live-status.ts`, `ui.css`: the connection note and the author's speed buttons.
- `src/config/visuals.ts`: `live { url, retrySeconds }`.
- `src/main.ts`: picks the source from the address.

## Tasks

- [x] Shared turn types, and turns without an answer.
- [x] Live source, with a stand-in socket in tests: hello, updates, garbled messages, protocol version, reconnect, stop, setSpeed.
- [x] Follow-world backlog, history restart, director catch-up.
- [x] Speed buttons and connection note.
- [x] Run against the scripted server (`--scripted --speed fastForward --step-ms 500`) on a spare port: screenshots, speed change, server restart.
- [ ] Hook up: checks, review, merge, tell the backend.
