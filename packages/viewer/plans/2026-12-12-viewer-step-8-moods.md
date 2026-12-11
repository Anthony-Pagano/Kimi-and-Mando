# Viewer step 8: moods

**Goal:**
- Mando's face swaps with his mood: bored (the default), smug, guilty (eyes sideways, a sweat drop) or excited (big sparkly eyes, an open smile).
- Kimi shows hers with particles: calm (the default, nothing), frustrated (lilac-grey smoke puffs #D6D0E3 rising from her snout) or fed up (a tiny orange #FF8A3D and yellow #FFD45C flame).

**Branch:** `viewer-step-8-moods`, from `main`.

## Decisions (made with the reviewer overnight; recorded in `docs/decisions.md`)

- **Where a mood comes from:** the optional `mood` on each character's latest turn.
  - The values are the world's lists: Mando bored | smug | guilty | excited; Kimi calm | frustrated | "fed up".
  - A turn without a mood keeps the last mood shown. Before any mood arrives, each has their default.
  - Until the shared types with `mood` reach main (the backend's step 6), the viewer reads it carefully and accepts only the listed values. The prompts don't ask for a mood yet, so the mock script supplies them.
- **Mando's faces:**
  - The design asks for "swappable face textures". On the placeholder each face is a group of rounded parts (eyes, lids, brows, mouth, sweat drop, sparkles) in the config, and only the current mood's group is shown.
  - The real model (step 9) swaps the face material's picture instead, one image per mood. Both sit behind one `showMood(mood)`, so the rest of the viewer doesn't care which.
  - The parts shared by every face (fur, cream mask, eye patches, nose) stay on the head.
- **Kimi's particles:**
  - A fixed pool of small soft spheres (no new objects while running), each with its own see-through material.
  - Smoke: puffs come out of her snout every so often, rise, swell and fade.
  - Flame: a quick flicker of small orange and yellow blobs just above her snout, short-lived, rising a little.
  - Particles live in the world, not on her, so a trail is left behind as she flies.
  - Every rate, size, speed, lifetime and colour is in the config.
  - Calm emits nothing, and particles already out finish their lives.
- **History:** the mood isn't shown in the history panel. The faces and particles are the display.

## Files

- `src/config/visuals.ts`: `MANDO_FACES` (a part group per mood, as children of his head), `characters.kimi.moods` (smoke and flame), and the mood lists.
- `src/characters/moods.ts`: `moodOf(mind)` (careful read), `nextMoods(current, entries)` (latest per character, keeping the last).
- `src/characters/mando-face.ts`: `createMandoFace(model, visuals)` with `show(mood)`.
- `src/characters/kimi-particles.ts`: `createKimiParticles(kimi, visuals)` with `group`, `setMood(mood)` and `update(seconds)`.
- `src/characters/director.ts`: tracks moods from new turns and passes them on.
- `src/data/mock-script.ts` and `mock-source.ts`: moods on some turns (the viewer's mood types until the shared ones land).

## Tasks

- [x] Mood reading: valid values only, missing keeps the last, defaults, both characters separately.
- [x] Faces: one per mood and only one shown; the default is bored; the parts stay inside the head; the guilty face has its eyes off to the side and a sweat drop; excited has an open mouth.
- [x] Particles:
  - calm emits nothing;
  - frustrated smoke rises and fades;
  - fed up flames are orange and yellow and short-lived;
  - the pool size is never exceeded and nothing is allocated per frame;
  - switching to calm lets particles finish.
- [x] Director wiring and the mock's moods.
- [x] Hook up: screenshots of every mood, checks, review, merge.
