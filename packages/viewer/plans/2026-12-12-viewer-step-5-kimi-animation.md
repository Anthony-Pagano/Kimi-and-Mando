# Viewer step 5: Kimi's procedural animation

**Goal:** Kimi feels alive with no rig and no clips: a hover bob, wing flaps, squash and stretch, and tilting toward whoever is speaking. Every speed and size in the config.

**Branch:** `viewer-step-5-kimi-animation`, from `main`.

## Decisions (made with the reviewer, overnight; recorded in `docs/decisions.md`)

- **All motion is maths on time.** Each frame, small pure functions (`bobAt`, `stretchAt`, `ease`) turn "seconds so far", "how fast she's flying" and "is she listening" into a bob, a stretch and blends; the animator applies them to her named pieces (body, wings, tail, head). Pure functions are easy to test and easy to tune.
- **Hover bob:** her body rises and falls on a slow sine wave around the point the director flies her to.
- **Wing flaps:** both wings beat up and down around their own joints. They beat faster while she flies than while she hovers, blending with her speed.
- **Squash and stretch:** she stretches tall while she's rising fastest and squashes while she's sinking, keeping her volume (wider when shorter). She also stretches a little along her flight when flying fast.
- **Lean:** she tips forward into her flight, more the faster she goes.
- **Tilting toward speakers** (her body also turns to face him while she hovers):
  - When a line is said aloud (a `mind` entry with `words: "aloud"`), she turns her head toward Mando's head and tilts it, for a few seconds.
  - If Mando is the one speaking, she's listening. If she is, she leans in toward him.
  - Written notes and unheard words don't count.
  - The head turn is clamped so she never twists past her shoulders.
- **Smoothing:** every change eases in and out at a configured rate, so nothing snaps.

## Files

- `src/config/visuals.ts`: `characters.kimi.motion` (bob, wings, tail, stretch, lean, listening).
- `src/characters/kimi-motion.ts`:
  - `bobAt`, `stretchAt` and `ease`: the pure maths.
  - `createKimiAnimator(kimi, visuals)`: `update(seconds, { speed, lookAt })` applies the pose to her pieces.
- `src/characters/director.ts`:
  - measures her speed each frame;
  - notes spoken lines from each update's log;
  - calls the animator.

## Tasks

- [x] **Config and pure pose.**
  - The bob stays within its height.
  - The wings swing within their angle, faster when flying.
  - Stretch keeps her volume (x·y·z = 1).
  - Lean grows with speed up to its cap.
  - The listening share eases in and out.
- [x] **Animator.**
  - It changes the named pieces and nothing else (her root stays where the director put it).
  - Her head turns toward a point on her left or right, within the clamp.
- [x] **Director.**
  - A spoken line makes her look at Mando for the configured time.
  - Written or unheard lines don't.
  - Her measured speed feeds the wings.
- [x] **Hook up:** screenshot, checks, review, merge.
