# Server protocol

How the world server and the 3D viewer talk. The types are in `packages/shared/src/protocol.ts`; this file explains them. The agents' side of the server (how prompts are built) is in `brain-loop.md`, not here.

Status: agreed with the viewer session on 2026-12-12, before the server exists (it comes in roadmap step 8). The samples below were recorded from a scripted run, so the viewer can build against them now.

## The connection

- One WebSocket, JSON text frames, one message per frame.
- Address: `ws://localhost:8787/` while developing (the port will be a server setting, not a game dial).
- The server talks; the viewer mostly listens. The only thing a viewer can send is a speed change.
- If the connection drops, the viewer reconnects and gets a fresh `hello`. There is no resume: the `hello` backlog covers what it missed.

## What the viewer sees, and what agents never see

The viewer is for the audience, so it gets everything: the whole world state and both agents' thoughts.

Thoughts stay private on the wire all the same. Nothing the viewer sends reaches an agent, and an agent's prompt is built inside the server from that agent's own memory and perception. Neither agent's prompt ever contains the other's thoughts (the privacy test in `packages/agents` checks this).

## Server to viewer

### `hello`: once, on connect

```json
{ "type": "hello", "protocol": 1, "state": { ...WorldState }, "clock": { ...Clock }, "backlog": [ ...LogEntry ] }
```

- `protocol`: the version number. If it isn't the one the viewer was built for, show an error rather than guess.
- `state`: the whole world now (`WorldState` in `packages/shared/src/world.ts`; `world.json` is a new one).
- `clock`: see below.
- `backlog`: the last game day of history (`viewer.backlogHours` in `dials.ts`, 24), oldest first, so a viewer who joins late can fill its history logs.

### `update`: after every tick

```json
{ "type": "update", "state": { ...WorldState }, "clock": { ...Clock }, "log": [ ...LogEntry ] }
```

One per tick (5 game minutes), in order. `state` is the world after the tick and the turns it led to. `log` is that tick's events first, then the turns, in the order they happened. Many updates have an empty log: the world still moved (needs drift, the clock advanced).

### `Clock`

| Field | Meaning |
| --- | --- |
| `speed` | `"paused"`, `"realTime"` (one game week per real week) or `"fastForward"` (as fast as the AI answers) |
| `rentDueAt` | The next rent deadline, 12am Monday Sydney time, as epoch milliseconds |
| `week` | Which game week this is, counting from 1 |

### `LogEntry`

Something that happened, a turn, or a weekly reflection:

```json
{ "kind": "event", "event": { "type": "rentPaid", "at": 1797771600000, "rent": 100, "coinsLeft": 30 } }
{ "kind": "mind", "mind": { ...MindEntry } }
{ "kind": "reflection", "reflection": { "who": "kimi", "at": 1797771600000, "week": 1, "text": "He made it, but only because Sunday scared him." } }
```

A reflection is what one of them wrote, privately, looking back on the week at the rent deadline: 2 or 3 sentences, `week` counting from 1. Only saved ones are sent. It comes in the rent-day update, after the rent events and before that tick's turns.

Events are the `WorldEvent` union in `world.ts`: `actionStarted`, `actionFinished`, `kimiActionStarted`, `kimiActionFinished`, `contentPosted`, `statsChecked`, `itemFound`, `rentPaid`, `evicted`, `newWeek`, `luckWeekRolled`, `luckEvent`. One of them, `luckWeekRolled`, says what kind of luck week it is; the audience may see it, though Mando never does.

### `MindEntry`: one agent's turn

| Field | Meaning |
| --- | --- |
| `who` | `"mando"` or `"kimi"` |
| `at` | Game time of the turn |
| `trigger` | Why they thought now, like `"heartbeat"`, `"rent day"`, `"Kimi spoke to you"`, `"finished watchTv"`. Free text, for display only |
| `response` | Their reply exactly as validated: `thought`, `speech`, `action`, sometimes `minutes`, and an optional `mood`. Null if there was no usable reply. |
| `outcome` | `started` (it went ahead), `rejected` (the world refused it), `invalid` (garbled reply), `failed` (the AI call failed) |
| `reason` | Why it was refused, or what was wrong with the reply; otherwise null |
| `words` | `"aloud"` (the other heard it), `"written"` (Kimi's note, plan or content idea), `"unheard"` (there was speech but nobody heard it, e.g. the action was refused), or null (no speech) |

Moods, when given: Mando `bored`, `smug`, `guilty`, `excited`; Kimi `calm`, `frustrated`, `fed up` (`agent-response.ts`). A missing mood means the agent didn't say; keep the last one or use a neutral face.

## Viewer to server

```json
{ "type": "setSpeed", "speed": "fastForward" }
```

The server applies it and every following `clock` shows it. Anything else the viewer sends is ignored.

## Samples

In `docs/design/protocol-samples/`, recorded from a scripted Sunday night with no AI (rent is paid at midnight):

- `world.json`: a new world (`npm run --silent sample-world > docs/design/protocol-samples/world.json`).
- `hello.json`: what a viewer connecting at the end of that night receives.
- `updates.jsonl`: every update of the night, one per line.

Regenerate the last two with `npm run protocol-samples`. Tests fail if any sample falls behind the code, so they are always the real shapes.
