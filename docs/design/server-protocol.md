# Server protocol

How the world server and the 3D viewer talk. The types are in `packages/shared/src/protocol.ts`; this file explains them. The agents' side of the server (how prompts are built) is in `brain-loop.md`, not here.

Status: agreed with the viewer session on 2026-12-12. The server (`packages/server`) speaks it from step 8; the samples below were recorded from a scripted run.

## The connection

- One WebSocket, JSON text frames, one message per frame. Messages are compressed if the viewer can take it, as every browser does: a scripted day's `hello` is about 310 KB, and 10 KB on the wire.
- Address: `ws://127.0.0.1:8787/` while developing (`SERVER_SETTINGS` in `packages/server/src/settings.ts`, not a game dial). It listens on this machine only, unless started with `--open` (for a host with a front door of its own, see `../hosting.md`). The same port gives out the built page, which finds the world at its own address (`wss://` on a secure site, see `../hosting.md`).
- The server talks; the viewer listens. The only thing a viewer can send is a speed change, and the server ignores it unless it was started with `--controls`.
- At most 200 viewers at once. One more is closed with code 1013 ("try again later") and no `hello`; the viewer says it's full and tries again every 30 seconds.
- The server pings every viewer every 30 seconds (a browser answers by itself) and lets go of those who didn't answer the last one. It cuts off a viewer with more than 4 MB still waiting to be sent.
- If the connection drops, the viewer reconnects and gets a fresh `hello`. There is no resume: the `hello` backlog covers what it missed.

## What the viewer sees, and what agents never see

The viewer is for the audience, so it gets everything: the whole world state and both agents' thoughts.

Thoughts stay private on the wire all the same. Nothing the viewer sends reaches an agent, and an agent's prompt is built inside the server from that agent's own memory and perception. Neither agent's prompt ever contains the other's thoughts (the privacy test in `packages/agents` checks this).

## Server to viewer

### `hello`: once, on connect

```json
{ "type": "hello", "protocol": 7, "state": { ...WorldState }, "clock": { ...Clock }, "backlog": [ ...LogEntry ], "past": [ ...PastMoment ] }
```

- `protocol`: the version number. If it isn't the one the viewer was built for, show an error rather than guess.
- `state`: the whole world now (`WorldState` in `packages/shared/src/world.ts`; `world.json` is a new one), except for what's in his videos: a draft comes with its title, and an empty shot list and caption. `interests` (what he looked up) is always empty here too: it only ever grows, and the history says what he made of each thing. `workshop` (the things for his hobbies) has only the ones that are in the flat now, and is missing in a game that never had an item maker. `content.live` is null in a practice game. In a live one it says which videos are on their way up to Instagram, and the speed can't be changed. Nobody reads the joke before it's up, and a day of `past` stays small.
- `clock`: see below.
- `backlog`: the last game day of history (`viewer.backlogHours` in `dials.ts`, 24), oldest first, so a viewer who joins late can fill its history logs.
- `past`: the whole world at every step of that same game day, oldest first, for looking back. Each is `{ "state", "clock", "log" }`, exactly what that step's `update` said. A full day is 289 of them, since both ends count. It can reach less far back than `backlog`: it starts when the server first kept it. A speed change isn't a step, so it's not in it.

### `update`: after every tick

```json
{ "type": "update", "state": { ...WorldState }, "clock": { ...Clock }, "log": [ ...LogEntry ] }
```

One per tick (5 game minutes), in order. `state` is the world after the tick and the turns it led to. `log` is that tick's events first, then the turns, in the order they happened. `content.posted` is always empty here: every word of his last 10 videos, in each moment of a day, would be most of what's sent. Many updates have an empty log: the world still moved (needs drift, the clock advanced).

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

Events are the `WorldEvent` union in `world.ts`: `actionStarted`, `actionFinished`, `kimiActionStarted`, `kimiActionFinished`, `videoFilmed`, `filmingFailed`, `videoRefused`, `uploadFailed`, `videoSent`, `videoUp`, `videoEdited`, `videoLeftAlone`, `videoBinned`, `contentPosted`, `videoResult`, `videosAllDied`, `statsChecked`, `itemFound`, `topicRated`, `researchFailed`, `interestKept`, `interestPassed`, `interestFaded`, `hobbyStarted`, `hobbyLevel`, `itemAsked`, `itemArrived`, `itemNotMade`, `rentPaid`, `evicted`, `newWeek`, `luckWeekRolled`, `luckEvent`. `actionStarted` and `actionFinished` say which `hobby` it was for, if it was for one. One event, `luckWeekRolled`, says what kind of luck week it is; the audience may see it, though Mando never does.

### `MindEntry`: one agent's turn

| Field | Meaning |
| --- | --- |
| `who` | `"mando"` or `"kimi"` |
| `at` | Game time of the turn |
| `trigger` | Why they thought now, like `"heartbeat"`, `"rent day"`, `"Kimi spoke to you"`, `"finished watchTv"`. Free text, for display only |
| `response` | Their reply exactly as validated: `thought`, `speech`, `action`, sometimes `minutes`, and an optional `mood`. Null if there was no usable reply. |
| `outcome` | `started` (it went ahead), `rejected` (the world refused it), `invalid` (garbled reply), `failed` (the AI call failed) |
| `reason` | Why it was refused, or what was wrong with the reply; otherwise null. For `failed` it's always "the AI couldn't be reached": the details are only in the server's own log |
| `words` | `"aloud"` (the other heard it), `"written"` (Kimi's note, plan or content idea), `"unheard"` (there was speech but nobody heard it, e.g. the action was refused), or null (no speech) |

Moods, when given: Mando `bored`, `smug`, `guilty`, `excited`; Kimi `calm`, `frustrated`, `fed up` (`agent-response.ts`). A missing mood means the agent didn't say; keep the last one or use a neutral face.

## Viewer to server

```json
{ "type": "setSpeed", "speed": "fastForward" }
```

Only for the author, on their own machine: without `--controls` the server ignores it. With it, the server applies it and sends every viewer an `update` at once: the world as it is, the new `clock`, and an empty `log`. Every following `clock` shows it too. Setting the speed it already has sends nothing. Anything else the viewer sends is ignored.

An update can arrive with an empty `log` for this reason; it only means the clock changed.

## Samples

In `docs/design/protocol-samples/`, recorded from a scripted Sunday night with no AI (rent is paid at midnight):

- `world.json`: a new world (`npm run --silent sample-world > docs/design/protocol-samples/world.json`).
- `hello.json`: what a viewer connecting at the end of that night receives.
- `updates.jsonl`: every update of the night, one per line.

Regenerate the last two with `npm run protocol-samples`. Tests fail if any sample falls behind the code, so they are always the real shapes.

## Running the server

```
npm run server                       # carry on the saved game (or start one in real time)
npm run server -- --new --speed fastForward --seed 7
npm run server -- --new --scripted --controls --speed fastForward --step-ms 500   # no AI, free: for testing the viewer
```

With the page built (`npm run build`), watch at http://127.0.0.1:8787/. `docs/hosting.md` says how to put it online.

| Option | Meaning |
| --- | --- |
| `--new` | Start a new game at the current time, replacing the save (the old one is kept as `data/game.json.bak`) |
| `--speed paused\|realTime\|fastForward` | The speed to run at (a saved game keeps its own otherwise; a new one runs in real time) |
| `--seed N` | Seed for a new game's dice |
| `--data FOLDER` | Keep the game in another folder (default `data`), so trying something out never touches the real one |
| `--controls` | Viewers can change the speed, with the buttons that `?controls` in the page's address shows. Never on a public site |
| `--dollars-a-day N` | The most the AI may cost in one day, in US dollars (default 0.25; up to 20) |
| `--port N` | The viewers' port (default 8787). The server listens on 127.0.0.1 only: `ws://127.0.0.1:8787/` |
| `--open` | Listen to other computers too, for a host with a front door of its own (`../hosting.md`). Refused together with `--controls` |
| `--scripted` | Scripted agents instead of the AI: they go round a fixed list of replies |
| `--videos` | Make every video he posts into a real one. Without it that happens only in real time with the AI, and never with `--open` in a practice game. With `--open` it takes a video worker (docs/hosting.md) |
| `--step-ms N` | At least N real milliseconds between steps, so a fast-forward can be watched, and longer after a step with thoughts or lines in it, so they can be read (default `DIALS.time.fastForwardMsPerTick`, 0: no waiting at all) |

- **Saving:** after every step, to `data/game.json` (git-ignored), written whole or not at all. Ctrl+C finishes the step, saves and stops; starting again carries on exactly where it stopped, dice included.
- **The last game day:** saved just before the game each time, to `data/past-day.json`. It's a separate file so the game never depends on it. If it's damaged, can't be read or saved, or belongs to another game (you put `game.json.bak` back), the server says so and carries on with nothing to look back at yet. `--new` empties it, and it has no backup.
- **His videos** are made into `videos/mando/` in the data folder (git-ignored) while the world goes on, one at a time and at the lowest priority. The folder is the list: a `.json` is a video he posted, and it's done once its `.mp4` is beside it. Ctrl+C stops the one being made, and it starts again next time. One that fails, or takes over 4 hours, is tried again after 10 minutes, 1 hour and 6 hours, then set aside as `.failed.json` (take out the `.failed` to try once more). Nothing is sent anywhere.
- **The word table** his videos are compared with (`design/instagram.md`, "Originality") is downloaded once into `word-table/` in the data folder, 31 MB, while the world goes on. If it can't be, the server says so once and nothing is compared until the next start.
- **Real time:** a tick happens when the real clock reaches the world's next tick. If the server was off, it catches up tick by tick, AI included, so nothing in the gap (a rent day, say) is skipped.
- **An old save** is brought up to date when it's from a version that was played for real (`old-saves.ts`; so far versions 1, 5, 6 and 7). **A damaged one**, or one from any other version, stops the server with a message; `--new` starts over.
- **The daily spending limit:** each reply says what it cost, and the server adds it up for the day (Sydney time) in `data/spending.json`. At the limit the world waits until midnight, then catches up; viewers see it stand still. A step that has begun is finished, so a day can go over by a cent or so. A reply without a price counts as $0.005. A fast-forward reaches the limit after about 5 game days. If the count can't be read or written, the server doesn't start, and says why.
- **When the AI fails** (rate limit, provider down), the server waits 5 s before the next step, doubling up to 5 min while it keeps failing, and prints one line saying why. The first turn that succeeds resets the wait.
- **At startup** a real-time game says how far it is behind the clock (it catches up) or ahead of it (it waits).

## The map of his interests

Not a message: the page fetches `/interests.json` when someone opens the map (`InterestMap` in `packages/shared/src/interest-map.ts`, made by `packages/server/src/interest-map.ts`). It has everything he ever looked up, so it would be too much to send at every step. It's made again only after the next step, and counts towards the month's data. It leaves out the addresses of the pages he read.
