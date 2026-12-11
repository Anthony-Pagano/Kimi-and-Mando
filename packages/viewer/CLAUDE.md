# Viewer package

The 3D viewer: a three.js page (Vite + TypeScript) that shows the apartment, Mando and Kimi, their bubbles and their history. Read `docs/design/viewer.md` and `docs/design/art-style.md` before changing anything here.

## Rules

- **Stay in this package.** Work only inside `packages/viewer`. Don't edit `packages/shared`, `packages/sim`, `packages/agents`, the other design docs or `prompts/`.
- **Shared types, unchanged.** Use the types from `@kimi-mando/shared` exactly as they are. If something the viewer needs is missing, ask the author; don't change them. Viewer-only shapes (like the feed of thoughts and speech) are built out of the shared types, inside this package.
- **No simulation logic.** The viewer only displays the states and events it receives. It never decides what happens: no needs, no rules, no dice. The mock source plays back made-up states and events; it doesn't simulate.
- **One config file for visuals.** Every tunable visual value (colours, sizes, positions, speeds, timings) lives in `src/config/visuals.ts`. No magic numbers elsewhere.
- **Follow the art style** in `docs/design/art-style.md`: soft, rounded toy style; palette colours from that file.
- **Free only.** Free tools and assets only (for example Mixamo, Quaternius CC0, Blender). Ask the author before anything that costs money.

## Commands

- `npm run dev -w @kimi-mando/viewer`: start the viewer at http://localhost:5173.
- `npm test` and `npm run typecheck` from the repo root cover this package too.

## Steps

Built one step at a time from the author's viewer brief, stopping for review after each. Plans live in `packages/viewer/plans/`.
