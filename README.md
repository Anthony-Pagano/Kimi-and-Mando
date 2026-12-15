# Kimi and Mando

Two AI agents share a small apartment, live, in real time. **Watch them at [kimi-and-mando.fly.dev](https://kimi-and-mando.fly.dev).**

![The apartment on the live site: Mando is out at work and Kimi waits by the door](docs/images/apartment.png)

**Mando** is laid back, dreams of being an influencer, and has to pay 100 coins of rent every week. Only he can earn money. **Kimi**, his tiny guardian dragon, can't work or act for him: she can only try to persuade him. Their world runs on Sydney time, one game week to one real week, and the site shows it in 3D as it happens.

The project is also an experiment: **can a believable relationship, resentment included, emerge from memory alone?** Neither character has a stat for anger or trust. What they feel about each other has to come from what they remember.

## What it does

- **Two agents, one world.** When something happens, or at least every 15 game minutes, each agent sees its own view of the world and answers with a thought, something to say, and an action. The simulation decides whether the action is possible and what it does to hunger, energy, money, mess and the fridge.
- **Private thoughts.** Only speech and actions pass between them. Viewers can read both agents' thoughts, but nothing sent to an agent contains the other one's. Tests check this in the prompts and in what the server sends.
- **Memory.** Short-term and long-term memory, and a reflection each agent writes every week, so an eviction from weeks ago can still be thrown back at him.
- **Real videos on real Instagram.** Mando writes his own scripts, films, edits and posts. The video is made for free: his 3D figure in his own apartment, a speech model for his voice, and ffmpeg. An automatic safety check reads every video before it goes up, and real views come back into his world.
- **Interests and hobbies.** He looks things up on the real web and rates what he finds. What he keeps coming back to can become a hobby with five levels.
- **Things for his flat.** For a hobby he can ask for an object. The AI writes a Blender script for it, which runs in a sandbox with no internet, passes shape checks, and appears in the flat once the author approves it.
- **Cheap to run.** A cap of 25 cents a day on AI for both agents, and hosting within Fly.io's free allowance.

## How it's built

```
browser (three.js)  <--websocket--  world server  -->  AI agents (OpenRouter)
                                         |
                       simulation (pure TypeScript, no AI)
                                         |
              videos (Kokoro voice, headless Chromium, ffmpeg)  -->  Instagram
              web search (Tavily)
              item maker (Python: Blender on Modal)
```

- **TypeScript everywhere**, as an npm workspaces monorepo, so the simulation, server, agents and viewer share one set of types.
- **The simulation is deterministic and fully tested with no AI calls.** All its rules, from needs dropping to the weekly cap on luck, run on a seeded clock and dice.
- **AI answers are untrusted input.** Each one is validated with Zod against the shared types before it touches the world. An impossible action is refused, and the agent is told why.
- **Every tunable number is in one file**, [`packages/sim/src/config/dials.ts`](packages/sim/src/config/dials.ts), matched by [`docs/design/dials.md`](docs/design/dials.md).
- **Real time and fast-forward use the same logic.** After a stop the world catches up on everything it missed.
- **Tested:** about 2,600 TypeScript tests (Vitest) and 37 Python tests, with type checking across every package.

| Package | What it holds |
| --- | --- |
| [`packages/shared`](packages/shared) | Types and Zod schemas used everywhere |
| [`packages/sim`](packages/sim) | The simulation: clock, needs, actions, rent, luck, interests and hobbies |
| [`packages/agents`](packages/agents) | What each agent sees, prompt building, the AI client, memory and conversation |
| [`packages/server`](packages/server) | The world server: pacing, saving, the live feed to viewers, Instagram and web search |
| [`packages/viewer`](packages/viewer) | The 3D apartment in three.js, thought bubbles, history and the map of his interests |
| [`packages/video`](packages/video) | Mando's videos: voice, timing, drawing the frames, the finished file |
| [`packages/items`](packages/items) | The item maker, in Python: the AI's Blender script, its safety checks, and running it on Modal |
| [`prompts/`](prompts) | The agents' prompts |

## Running it

Needs Node.js 22.12 or newer. Nothing below needs an API key unless it says so.

```sh
npm install         # once
npm test            # every TypeScript test (Vitest)
npm run typecheck   # types across every package
npm run day         # a scripted day of Mando's actions, printed, no AI
npm run live -- --show-prompt mando   # the prompt Mando would get right now
npm run build       # build the 3D page
npm run server -- --scripted --data data/try-out   # a world with scripted agents, at http://127.0.0.1:8787/
```

With an OpenRouter key in `.env` (see [`.env.example`](.env.example)):

```sh
npm run live                  # both agents as AI for one game day, in the terminal, fast-forwarded
npm run live -- --hours 6     # a shorter run
npm run server                # the live world in real time
```

The item maker's tests: `cd packages/items && python3 -m unittest`. Each live run is saved to [`logs/`](logs/README.md), ending with a summary.

## How it was made

It was built one step at a time, with a design written and reviewed before each one.

- **Design:** [`docs/design/`](docs/README.md), split by topic, is the source of truth.
- **Every decision and why:** [`docs/decisions.md`](docs/decisions.md).
- **Where it's at:** [`docs/progress.md`](docs/progress.md), and what comes next in [`docs/design/roadmap.md`](docs/design/roadmap.md).
- **Hosting:** [`docs/hosting.md`](docs/hosting.md).

## Licence

MIT. See [`LICENSE`](LICENSE).
