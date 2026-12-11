# Viewer step 10: the real Kimi, from Blender

**Goal:** a Blender-made Kimi (`packages/viewer/public/models/kimi.glb`), "no rig, with separate wings, tail and face", that the viewer loads in place of the placeholder. Free tools only.

**Branch:** `viewer-step-10-blender-kimi`, from `main`.

## Decisions (made with the reviewer; recorded in `docs/decisions.md`)

- **Made by a script, like Mando:** `packages/viewer/blender/build_kimi.py`, run headless. The parts both scripts use (rounded shapes, colours, painted face shells, export) moved into `packages/viewer/blender/toy_shapes.py`. Mando's file was rebuilt with the shared parts to check nothing changed: it passed every test, with only the order of its numbers different, so the committed file was kept.
- **No rig:** her motion (`kimi-motion.ts`, step 5) already moves her in code. So the file is a tree of joints, empties named `body`, `head`, `wingLeft`, `wingRight` and `tail`, at the placeholder's pivots and resting angles, each holding its rounded parts. The motion code is unchanged.
- **Resting pose:** the motion sets the body's and head's turn and size outright, so in the file those two rest unturned and at full size. A test checks it, rather than the motion keeping each file's own resting values.
- **Same size and shape as the placeholder**, so her hovering spots, bubbles and the snout point her smoke and flame come from fit both. The art style's extras are added: two round purple spines on the back of her head, a curled tail with a round purple tip.
- **Face:** her big shiny dark eyes with white highlights and pink cheeks are painted on one thin shell over the front of her head (`face`), like Mando's faces. She has one face: her moods show as smoke and flame.

## Files

- `packages/viewer/blender/build_kimi.py`, `toy_shapes.py`; `build_mando.py` now uses `toy_shapes.py`. The README covers both.
- `packages/viewer/public/models/kimi.glb` (about 0.6 MB).
- `src/characters/load-kimi.ts`: `loadKimi` (from GLB bytes; throws naming a missing piece) and `findKimi` (the file, or the placeholder; the console says which).
- `src/characters/fetch-model.ts`: fetching a model file, shared by both characters.
- `src/config/visuals.ts`: `characters.kimi.glb` (path, wait, piece names).
- `src/characters/director.ts`: takes Kimi's model as an option; `main.ts` loads both characters together.
- `src/characters/kimi-glb.test.ts`: pieces and face, size, pivots and resting angles, unturned body and head, the snout point, the see-through face shell, and the motion moving her.

## Tasks

- [x] Shared Blender parts; Mando rebuilt and checked.
- [x] Build script and file.
- [x] Loader, config, director option, main.
- [x] Tests.
- [x] Looked at: side by side with the placeholder, front and side; in the apartment.
- [x] Review (GO), then: fallback tests for `findKimi` and `loadKimi`, and her file test now checks each piece hangs from her body and the snout point sits in front of her snout.
