# Tech stack

Everything is written in TypeScript, so the simulation, world server and 3D viewer share one set of types.

- **Simulation and world server:** TypeScript on Node.js. Shared types define the world state, needs, actions, events and each agent's response (thought, speech, action).
- **AI responses:** parsed and validated against those types (for example with Zod), so an invalid or impossible action is rejected before it reaches the world.
- **Storage, from the memory stage:** Postgres, with vector search for memory retrieval later. For now (step 8) the world server saves one JSON file, `data/game.json`, behind a small `GameStore` interface (`load`, `save`), so Postgres can replace it without touching the rest. The last game day, for viewers looking back, is a second file, `data/past-day.json`, which the game can do without.
- **Viewer:** three.js in the browser, using the same types.
- **Instagram** (`packages/server/src/instagram`, step 9): Node's own `fetch`, and nothing else. Finished videos wait for Instagram on the site itself. Only a live game uses any of it.
- **Mando's videos** (`packages/video`, step 9): all free. They're made on this computer, or for the public site on another one, the video worker (docs/hosting.md).
  - **Voice:** Kokoro, a small speech model, through `kokoro-js`. It's downloaded once, about 90 MB.
  - **Pictures:** the viewer's film page (`packages/viewer/film.html`), drawn in a browser with no window (`playwright-core`). Install the browser once with `npx playwright-core install chromium-headless-shell`.
  - **Joining:** ffmpeg, through `ffmpeg-static`.
- **Tests:** world rules (needs, actions, rent, the luck cap) are tested with no AI calls, using Vitest.
- **Scripts:** tsx runs TypeScript scripts directly, such as the `npm run day` demo.

## Repository layout

An npm workspaces monorepo. Packages are created only when a step needs them.

```
packages/
├── shared/   types used everywhere: world state, needs, actions, events, agent responses
├── sim/      the simulation: clock, needs, actions, economy, luck, events, config/dials.ts
├── agents/   perception (privacy), prompt building, AI client, response validation, memory, conversation
├── server/   world server: pacing, saving, live updates to viewers (npm run server)
├── video/    Mando's videos: voice, timing, drawing the frames, the finished file (npm run video)
└── viewer/   later: three.js apartment, thought bubbles, history logs
tools/        later: fast-forward runner, log reader, mood-over-time analysis
```

The text prototype needs only `shared`, `sim` and `agents`.
