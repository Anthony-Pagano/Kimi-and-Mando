# Step 9a: One Video Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow `docs/workflow.md`.

**Goal:** a shot list written by hand becomes a finished video of Mando talking to the camera, with a voice, a moving mouth and captions, and the author can pick his voice from samples.

**Architecture:**
- The shot list is a Zod schema in `packages/shared`, so Mando's replies can be checked against it in step 9b. Its limits are dials, checked by a pure function in `packages/sim`.
- A new page in the viewer, `film.html`, shows one shot on the real stage and hands back one picture per frame. It reuses the director, so he looks exactly as he does in the live apartment.
- A new package, `packages/video`, makes the voice, works out the timing, asks the page for every frame, and joins pictures and sound into an MP4.

**Tech Stack:** TypeScript, three.js (the viewer), Kokoro through `kokoro-js` (voice, free, runs locally, Apache-2.0), `playwright-core` with a headless Chromium (drawing), `ffmpeg-static` (joining).

**Spec:** `docs/design/instagram.md`, build order 1 and "Making a video".

## Global Constraints

- Upright 9:16, 720 × 1280, 24 frames a second, MP4: H.264 video, AAC sound, no edit lists, index at the front of the file.
- 1 to 12 shots, 5 to 60 seconds in all, captions up to 2,200 characters and 30 hashtags.
- The desk camera, the ring light and the interface (bubbles, stats) never show. Kimi floats in the background and says nothing.
- The voice is a stock synthetic one, never a copy of a real person's. Free tools only.
- Nothing here talks to Instagram, changes the world state or touches `prompts/`.
- Game limits go in `packages/sim/src/config/dials.ts`; what a shot looks like in `packages/viewer/src/config/visuals.ts`; how the file is made in `packages/video/src/config/settings.ts`.

## Rulings

1. **A separate package.** The design says videos belong with the server. The server will call `packages/video`, but the voice and browser are about 1 GB of downloads that the world and its tests don't need, so they get their own package.
2. **One page per shot.** Each shot opens a fresh page, so nothing is left over from the shot before, and several shots can be drawn at once.
3. **Poses are the viewer's own actions.** Each pose in the menu stands for an action and a room the director already knows, with small changes for filming (lying down awake, no phone in the vlog, no ring light).
4. **The mouth is a dark oval over his painted one**, growing with the loudness of the voice, so his Blender model doesn't change.
5. **Sounds are made in code** from simple waves and noise, so there's nothing to license.
6. **Each sound has its own moment:** a pop, ding or whoosh at the start of its shot; a record scratch, drum hit or sad trombone right after the line.

## Review Focus

1. A line with emoji, curly quotes or one very long word: the captions wrap inside the picture and the voice doesn't fail.
2. A shot with no line: it lasts its silent length and his mouth stays shut.
3. Lines that turn out longer than 60 seconds once spoken: a clear message before any frame is drawn.
4. The browser or ffmpeg failing, or Ctrl+C halfway: no half-made file where the finished video should be.
5. No browser installed: a message with the command that installs it, not a stack trace.

## Tasks

### Task 1: The shot list

**Files:**
- Create: `packages/shared/src/shot-list.ts`, `packages/shared/src/shot-list.test.ts`
- Create: `packages/sim/src/video/check-shot-list.ts`, `packages/sim/src/video/check-shot-list.test.ts`
- Modify: `packages/shared/src/index.ts`, `packages/sim/src/index.ts`, `packages/sim/src/config/dials.ts`, `docs/design/dials.md`

**Interfaces:**
- Produces, from `@kimi-mando/shared`:
  - `SHOT_POSES = ["deskTalk", "vlog", "bedLie", "couchLie", "couchTalk", "gaming", "cooking", "scrolling", "cheer", "slump"]`
  - `SHOT_ANGLES = ["closeUp", "medium", "wide", "low", "high"]`
  - `SHOT_MOVES = ["still", "slowZoom", "pullBack", "punchIn", "shake"]`
  - `SHOT_SOUNDS = ["none", "pop", "ding", "whoosh", "recordScratch", "drumHit", "sadTrombone"]`
  - `SHOT_SPEEDS = ["slow", "normal", "fast"]`
  - `shotSchema`, `shotListSchema` and the types `Shot` (`pose`, `angle`, `face: MandoMood`, `line`, `onScreen`, `move`, `sound`, `speed`) and `ShotList` (`title`, `shots`, `caption`)
- Produces, from `@kimi-mando/sim`: `checkShotList(list: ShotList): string | null` (the first thing wrong, or null) and `DIALS.video = { shots: { min: 1, max: 12 }, seconds: { min: 5, max: 60 }, titleMaxChars: 60, onScreenMaxChars: 60, captionMaxChars: 2200, maxHashtags: 30 }`

- [ ] **Step 1: Write the failing tests**
  - `shot-list.test.ts`: the design's example parses; `face`, `onScreen`, `move`, `sound` and `speed` default to `"bored"`, `""`, `"still"`, `"none"`, `"normal"` when left out; an unknown pose, an empty title and a missing `line` are each refused.
  - `check-shot-list.test.ts`: null for the example; a message naming the limit for 0 shots, 13 shots, a 2,201-character caption, 31 hashtags, and a 61-character title.
- [ ] **Step 2: Run them, see them fail:** `npx vitest run packages/shared/src/shot-list.test.ts packages/sim/src/video`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run `npm test` and `npm run typecheck`:** both pass
- [ ] **Step 5: Commit:** "Add the shot list a video is made from"

### Task 2: Timing, mouth and sounds

**Files:**
- Create: `packages/video/package.json`, `packages/video/tsconfig.json`, `packages/video/src/config/settings.ts`
- Create: `packages/video/src/sound/{mouth,effects,mix,wav}.ts`, `packages/video/src/timeline.ts`, each with a `.test.ts`
- Create: `packages/shared/src/film-job.ts` (the page and the package both need it)
- Modify: root `package.json` (workspace)

**Interfaces:**
- Produces, from `@kimi-mando/shared`:
  ```ts
  interface Caption { readonly from: number; readonly to: number; readonly text: string } // seconds into the shot
  interface FilmJob {
    readonly shot: Shot; readonly title: string | null; // the title shows on the first shot only
    readonly time: EpochMs; readonly mess: number;      // the apartment as it was when he filmed
    readonly frames: number; readonly fps: number; readonly width: number; readonly height: number;
    readonly mouth: readonly number[];                  // 0 (shut) to 1, one per frame
    readonly captions: readonly Caption[];
  }
  ```
- Produces, in `packages/video`:
  - `type Sound = { readonly samples: Float32Array; readonly rate: number }`
  - `mouthFrom(voice: Sound | null, startsAt: number, frames: number, fps: number): number[]`
  - `makeEffect(name: Exclude<ShotSound, "none">, rate: number): Sound`
  - `captionsFor(line: string, from: number, to: number): Caption[]`
  - `planVideo(list: ShotList, voices: readonly (Sound | null)[], scene: { time: EpochMs; mess: number }): { jobs: FilmJob[]; sound: Sound; seconds: number }`, which throws when the total is outside `DIALS.video.seconds`
  - `wavBytes(sound: Sound): Uint8Array`
- `VIDEO_SETTINGS`: 720 × 1280, 24 fps, sound rate 24,000; 0.2 s before a line and 0.35 s after; a silent shot lasts 2 s; captions of at most 5 words and 28 characters; speeds 0.85, 1 and 1.2; voice level 1, effects 0.35.

- [ ] **Step 1: Write the failing tests**
  - Mouth: all 0 with no voice; 0 before the line starts and after it ends; above 0.5 at the loudest frame; every value between 0 and 1; exactly `frames` long.
  - Captions: cover the line from `from` to `to` without gaps or overlaps; keep every word in order; at most 5 words each; a 60-character word is split, not lost; `""` gives none; emoji are kept whole.
  - Effects: each of the six is non-empty, under 2 s, never beyond ±1, and the same every time.
  - Plan: frames are `Math.round(seconds × 24)`; a shot without a line has 48 frames and a shut mouth; only the first job has the title; the sound lasts as long as the pictures to within one frame; a drum hit starts after its line and a pop at 0; a 61-second total throws "The video would be 61 seconds long; the most is 60."
- [ ] **Step 2: Run them, see them fail:** `npx vitest run packages/video`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run `npm test` and `npm run typecheck`:** both pass
- [ ] **Step 5: Commit:** "Work out a video's timing, mouth and sounds"

### Task 3: His voice

**Files:**
- Create: `packages/video/src/voice/voice.ts` (interface and text cleaning), `voice/kokoro.ts`, `voice/voice.test.ts`, `packages/video/src/voice-samples.ts`
- Modify: `packages/video/package.json` (`kokoro-js`), root `package.json` (`voice-samples`), `packages/video/src/config/settings.ts`

**Interfaces:**
- Produces: `interface Voice { speak(line: string, speed: number): Promise<Sound | null> }`; `speakable(line: string): string` (emoji and symbols out, curly quotes straight); `kokoroVoice(name: string): Promise<Voice>`; `VIDEO_SETTINGS.voice = { name: "am_puck", candidates: ["am_puck", "am_michael", "am_fenrir", "bm_george", "bm_fable", "bm_lewis"] }`
- `speak` returns null when nothing is left to say. The model is kept in `data/voice-model/` (git-ignored).

- [ ] **Step 1: Write the failing tests** for `speakable`: `"So… “funny” story 😂"` becomes `So... "funny" story`; `"😂😂"` becomes `""`; hashtags lose their `#`.
- [ ] **Step 2: Run them, see them fail**
- [ ] **Step 3: Implement.** Tests never load the model; `kokoro.ts` is checked by the samples.
- [ ] **Step 4: Run `npm run voice-samples`:** six WAV files in `data/voices/`, each saying the same three lines of the example
- [ ] **Step 5: Run `npm test` and `npm run typecheck`, then commit:** "Give Mando a free voice that runs on this computer"

### Task 4: The film page

**Files:**
- Create: `packages/viewer/film.html`, `packages/viewer/src/film/{film,film-looks,film-state,film-camera,overlay}.ts`, tests for all but `film.ts`
- Modify: `packages/viewer/src/config/visuals.ts` (a `film` section), `packages/viewer/package.json` if the page needs it

**Interfaces:**
- Consumes: `FilmJob` (Task 2).
- Produces, on the page: `window.film = { open(job: FilmJob): Promise<void>; frame(index: number): string; cover(): string }`. `frame` returns a JPEG as base64, and is called with 0, 1, 2… in order. `cover` is the first frame with the title.
- Inside: `filmVisuals(visuals: Visuals): Visuals` (the looks changed for filming), `filmState(job: FilmJob): WorldState`, `filmCamera(job, head: Vector3, facing: number, share: number, visuals): { position: Vector3; look: Vector3 }`, `wrapText(text, maxWidth, measure): string[]`

- [ ] **Step 1: Write the failing tests**
  - Every pose in `SHOT_POSES` has a pose entry whose action has a spot in its room; lying poses aren't asleep; `filmVisuals` leaves the original `VISUALS` unchanged.
  - `filmState` gives the pose's action and room, with the job's time and mess, and no help from Kimi lying about.
  - The camera: `slowZoom` ends nearer than it starts, `pullBack` farther, `still` doesn't move, `punchIn` jumps nearer halfway; for every pose and angle it stays inside the home and above the floor.
  - `wrapText`: never returns a line wider than `maxWidth`, even for one long word, and loses no characters.
- [ ] **Step 2: Run them, see them fail:** `npx vitest run packages/viewer/src/film`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Look at it.** Draw one still of all 10 poses at `medium`, and of `deskTalk` at all 5 angles. In each: his face is clear, nothing blocks it, no desk camera, ring light or bubbles, and the text is inside the picture. Fix the config until that's true.
- [ ] **Step 5: Run `npm test` and `npm run typecheck`, then commit:** "Film one shot of Mando in his apartment"

### Task 5: The finished file

**Files:**
- Create: `packages/video/src/render/{browser,encode,make-video}.ts`, `packages/video/src/main.ts`, `packages/video/examples/evicted.json`, `render/make-video.test.ts`
- Modify: `packages/video/package.json` (`playwright-core`, `ffmpeg-static`, `vite`), root `package.json` (`video`), `docs/design/tech-stack.md`

**Interfaces:**
- Consumes: `planVideo`, `wavBytes`, `Voice`, `window.film`.
- Produces: `makeVideo(list: ShotList, scene, out: string, deps: { voice: Voice; filmer: Filmer; encoder: Encoder }): Promise<{ video: string; cover: string; seconds: number }>`, where `Filmer.film(job, onFrame: (jpeg: Buffer) => Promise<void>): Promise<void>` and `Encoder.encode(framesDir, sound, out): Promise<void>`. Step 9b's server calls `makeVideo`.
- Command: `npm run video -- <shot-list.json> [--out file.mp4] [--voice name] [--time 15:00] [--mess 20]`, saving to `data/videos/` by default.

- [ ] **Step 1: Write the failing tests** with a fake voice, filmer and encoder: every frame of every shot is asked for once and reaches the encoder in order; a filmer that throws leaves no file at `out` and no temporary folder; the same for the encoder; a list that fails `checkShotList` stops before the voice speaks; a total over 60 seconds stops before anything is filmed.
- [ ] **Step 2: Run them, see them fail**
- [ ] **Step 3: Implement.** The encoder writes to a temporary file beside `out` and renames it when done. A missing browser gives: "No browser to draw with. Install it with: npx playwright-core install chromium-headless-shell".
- [ ] **Step 4: Make `examples/evicted.json` into a video** and check the file with ffmpeg: 720 × 1280, 24 fps, H.264, AAC, as long as planned. Write down how long it took.
- [ ] **Step 5: Run `npm test` and `npm run typecheck`, then commit:** "Make a shot list into a finished video"

### Task 6: Watch it, review, hand over

- [ ] **Step 1: Check frames from across the video** for his mouth, captions, title and Kimi, and fix what looks wrong
- [ ] **Step 2: Make the example with the three best voices** so the author can compare them in a real video
- [ ] **Step 3: One review** of the branch by a fresh reviewer; fix real problems test-first
- [ ] **Step 4: Run `npm test` and `npm run typecheck` fresh**
- [ ] **Step 5: Update** `docs/progress.md`, `docs/decisions.md` (the rulings above), `docs/design/roadmap.md` (step 9 and its five parts) and `docs/open-questions.md` (the account question is settled); commit, hand over and stop
