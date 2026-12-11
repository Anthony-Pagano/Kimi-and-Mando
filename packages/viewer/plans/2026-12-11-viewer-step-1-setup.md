# Viewer step 1: setup

**Goal:** a three.js app (Vite + TypeScript) in the monorepo workspaces that renders an empty scene with soft lighting and a camera the author can orbit.

**Branch:** `viewer-step-1-setup`, made from `main`, in its own worktree so the simulation session's folder is never touched.

## Approach

- The scene is built by a plain function, `createStage(visuals)`, that returns the three.js scene, its lights and the camera. It needs no browser, so Vitest can check it in Node.
- `main.ts` is the only browser code: it makes the WebGL renderer, attaches the orbit controls and runs the draw loop.
- Every colour, light strength, camera setting and orbit limit comes from `src/config/visuals.ts`.
- "Soft lighting": a sky/ground hemisphere light for gentle fill, one warm key light with soft, blurred shadows, and filmic tone mapping so colours don't blow out.
- The scene holds only a floor and one rounded test block, so the lighting and shadows can be judged. The block goes away in step 3 when the apartment arrives.

## Tasks

- [x] **Workspace:** add `packages/viewer` to the root `workspaces`; `packages/viewer/package.json` (scripts `dev`, `build`, `preview`, `typecheck`, `test`), `tsconfig.json` (adds the browser's DOM types), `index.html`.
- [x] **Config:** `src/config/visuals.ts` with `VISUALS.background`, `VISUALS.lights`, `VISUALS.camera`, `VISUALS.orbit`, `VISUALS.floor`, `VISUALS.testBlock`, `VISUALS.renderer`.
- [x] **Stage:** `src/scene/create-stage.ts`, `createStage(visuals): Stage` with `{ scene, camera, hemisphere, key, floor, testBlock }`.
  - Tests (`create-stage.test.ts`): background colour, both lights present with config strengths, the key light casts shadows with the configured blur, the floor receives shadows, the camera uses the config's field of view, position and target.
- [x] **Config checks:** `visuals.test.ts`: the orbit can't go under the floor (max polar angle below 90°), min distance below max, the camera starts inside the orbit limits.
- [x] **Browser entry:** `src/main.ts`: renderer with soft shadows and tone mapping from config, orbit controls with damping and limits from config, resize handling, draw loop.
- [x] Check `npm test`, `npm run typecheck`, and that `npm run build -w @kimi-mando/viewer` builds.
