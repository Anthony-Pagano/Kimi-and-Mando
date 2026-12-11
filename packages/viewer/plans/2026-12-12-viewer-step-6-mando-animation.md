# Viewer step 6: Mando's animation system

**Goal:** each action maps to a clip name (idle, walk, sit, sit with phone, sit gaming, lie down, eat, talk) in one config table. Code loads GLB clips and blends smoothly between them. Until real clips exist, the placeholder shows each state with simple poses.

**Branch:** `viewer-step-6-mando-animation`, from `main`.

## Decisions (made with the reviewer, overnight; recorded in `docs/decisions.md`)

- **One way to animate, whatever the model.**
  - Real clips and stand-in poses are both three.js animation clips, played by three's `AnimationMixer`, which cross-fades between them.
  - The placeholder gets stand-in clips built from keyframes in the config, for example "legs turned −90° to sit", or "legs swinging ±25° to walk".
  - A GLB brings its own clips.
  - So the blending code is the same for both, and swapping in the Blender Mando (step 9) is a file drop.
- **Clip names** are `idle | walk | sit | sitPhone | sitGaming | lieDown | eat | talk`. A config table maps every action to one; walking always plays `walk`.
- **Each clip belongs to a pose** (stand, sit or lie).
  - If an action's clip doesn't fit the pose of the spot he's at, the pose's basic clip plays instead (`idle`, `sit`, `lieDown`). For example, talking to Kimi while on the couch keeps him seated.
- **Height comes from the spot, motion from the clip.**
  - The director lifts him to the seat (or tray, or bed); clips only turn his joints. One sitting clip then works on every seat height.
  - The lie clip tips his body back.
- **Walking legs:** the placeholder's legs split into a left and a right leg under the hips, so the walk can swing them in turn.
- **GLB:** `public/models/mando.glb`, if present, replaces the placeholder at start-up.
  - The config maps the viewer's clip names to the clip names inside the file, and its piece names (head, shoulder, phone) to the file's node names.
  - If the file is missing or broken, the placeholder stays and the console says why.
- **Blend time** (seconds), walk cycle speed and all stand-in pose angles live in the config.

## Files

- `src/config/visuals.ts`:
  - `characters.mando.clips`: the action → clip table, each clip's pose, and the stand-in keyframes.
  - `characters.mando.glb`: the file path, clip names and piece names.
  - Placeholder legs split into `legLeft` and `legRight` inside `legs`.
- `src/characters/mando-clips.ts`:
  - `clipFor(action, pose, walking, visuals)`;
  - `liftFor(pose, seat, visuals)`: how high his body is raised;
  - `buildStandInClips(visuals)`.
- `src/characters/mando-animator.ts`: `createMandoAnimator(model, clips, visuals)`: `play(name)`, `update(seconds)`, `playing`.
- `src/characters/load-mando.ts`:
  - `placeholderMando(visuals)`;
  - `loadMando(bytes, visuals)`: GLB to a model with pieces and clips;
  - `findMando(visuals)`: the GLB if it's there, else the placeholder.
- `src/characters/director.ts`:
  - uses lifts (eased over the blend time) and the animator instead of `poseMando`;
  - accepts a loaded Mando (`options.mando`), and says which clip he's playing (`mandoClip`).
- `src/main.ts`: tries the GLB, falls back to the placeholder.

## Tasks

- [x] **Clip table and choice.**
  - Every action has a clip from the list.
  - Every clip has a pose.
  - Walking plays walk.
  - A clip that doesn't fit the pose falls back to the pose's basic clip.
  - Phone actions on a seat play sitPhone; gaming plays sitGaming; sleep and nap play lieDown; eating plays eat.
- [x] **Stand-in clips.**
  - All eight exist.
  - Every track points at a real piece.
  - Sit turns the legs forward; lie tips the body back.
  - Walk swings the legs in turn.
  - Sit with phone raises the right arm with the phone.
- [x] **Animator.**
  - Playing a clip fades it in and the old one out over the blend time, with weights adding up to 1.
  - Playing the same clip again changes nothing.
  - An unknown clip name falls back to idle.
- [x] **GLB loading.**
  - In the test, the placeholder and its clips are exported to a GLB and loaded back.
  - The clips are found by their configured names, the pieces are mapped, and the animator plays them.
  - A missing clip in the file falls back to idle.
- [x] **Director.**
  - Walking plays walk; arriving plays the spot's clip.
  - Lifts match the seat.
  - Kimi still finds his head and shoulder.
- [x] **Hook up:** screenshots of each clip, checks, review, merge.
