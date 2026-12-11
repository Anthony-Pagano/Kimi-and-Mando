# Actions milestone 1b: the room reacts (implementation plan)

**Goal:** the furniture answers what they do (TV, burner, sink, shower, ring light, laptop, fridge), and soft particles come off it (steam, bubbles, water, "Z"s). Everything is off unless something uses it.

**Spec:** `2026-12-12-viewer-actions-design.md`, sections 3, 5 and 6. Builds on milestone 1a (`2026-12-12-viewer-actions-1a.md`).

**Architecture:** three layers, as in 1a.
1. **Data** (`visuals.ts`): furniture gets named pieces; a *reaction* names the pieces it switches on; an *effect* describes one kind of particle; each look lists its reactions and effects.
2. **Deciding** (pure): `mandoNow` picks the look's lists for the shown time, and `roomNow` turns those plus the world into "what's on, and how far".
3. **Showing:** `createReactions` (furniture) and `createParticles` (effects) do what they're told. The director calls both, so the studio page gets them too.

## Decisions

- **A piece says what being on means:** `show` (it appears), `glow` (its glowing parts light up; dark when off), `hinge` (it swings to its open angle) or `grow` (its parts appear one after another). Every piece starts off. A reaction is on by an amount from 0 to 1, so the ring light can be soft (the camera is set up) or full (filming), and the plates can pile up.
- **The lamp on the nightstand stays lit.** Nothing in the design uses or switches it, and the author's rule names the TV and the ring light.
- **TV pictures are painted in plain code** onto a small grid of colours that the graphics card blurs up to size: soft shapes, no image files, and testable without a browser. The TV lights the room in the picture's average colour.
- **The fridge becomes one tall door hinged on its left** (handles on the right). The default camera looks from the front right, so a door hinged on the right would hide the lit inside.
- **Mando goes by the fridge first** when he starts eating from it or cooking (a look's `via`). The design says the door "opens as he passes", but his way to the stool or the stove never passes it. He stops for a moment, then walks on. A page opened in the middle of the meal puts him straight at the stool.
- **Effects and reactions wait until he has settled**, except the fridge door, which opens because someone who needs it is near.
- **Shower water is particles** (falling drops), not a furniture piece: it has to move. The shower head moves over him.
- **Particles:** each effect has its own set of shapes, made once and sized from how often and how long they live, so a busy effect never starves another. Flat shapes ("Z") turn to face the camera.
- Shapes for later milestones (hearts, stars, arrows, sparkles) are config entries and wait until something uses them.

## Review focus

1. **Settled:** nothing but the fridge door is on while he walks, and everything goes off the moment the action ends, even if he hasn't moved.
2. **Same spot, new action** (TV, then gaming): the picture switches without him getting up.
3. **A long frame or a paused tab** never makes more particles than the effect's own set.
4. **Opened mid-action:** the plates are already piled to the right height, and he makes no trip to the fridge.
5. **Plans change on the way to the fridge:** the trip is dropped.

---

### Task 1: Furniture pieces and reactions

`visuals.ts`, `scene/shapes.ts` (`buildGroup` moves here from `characters/models.ts`), `scene/apartment.ts`, new `scene/reactions.ts`.

- `FurnitureSpec.pieces?: readonly FurniturePiece[]`, where `FurniturePiece` is a `PartGroup` plus `on`, `openAngle?` and `light?` (`{ at, color, intensity, reach }`).
- `Apartment.pieces`: every piece by `"furniture.piece"` (`"tv.screen"`).
- `REACTIONS: Record<ReactionName, { pieces, growing?, picture? }>`.
- `createReactions(apartment, visuals): { show(amounts), update(seconds) }`. If two reactions use one piece, the larger amount wins.

Tests (`reactions.test.ts`, `apartment-config.test.ts`):
- [x] `every reaction's pieces exist`
- [x] `everything is off to begin with: hidden, dark or shut`
- [x] `a glowing piece lights with its amount and goes dark again`
- [x] `a growing piece shows a share of its parts`
- [x] `a hinged piece swings at its speed and shuts again`
- [x] `two reactions on one piece: the stronger wins`

### Task 2: Moving pictures

New `scene/pictures.ts`: `createPicture(visuals): { texture, average, paint(name, seconds) }`.

- [x] `the game changes much faster than the show` (average change per colour over a tenth of a second)
- [x] `the game is brighter and more colourful than the show`
- [x] `the average is the colour of what was painted`
- [x] in `reactions.test.ts`: `the TV's light follows its picture`

### Task 3: One particle emitter for everything

New `scene/particles.ts`; `characters/kimi-particles.ts` goes, and its tests move.

- `EFFECTS: Record<EffectName, EffectSpec>` (shape, where from, spread, colours, how often, life, velocity, drift, size, opacity, glow).
- `createParticles(findPlace, visuals, random): { group, show(names), update(seconds), live(name) }`.
- Kimi's mood picks `kimiSmoke`, `kimiFlame` or nothing, from a config table.

- [x] every case of the old `kimi-particles.test.ts`, on the new emitter
- [x] `every effect has a shape and a sane set size`
- [x] `two effects run side by side, each from its own place`
- [x] `a stopped effect's particles finish their lives`
- [x] `flat shapes face the camera`

### Task 4: What the room shows now

`look-now.ts` (a look's `room` and `effects`, following its phases), new `characters/room-now.ts`, `director.ts`.

- `roomNow(world, mando: MandoNow, where: { settled, mando, kimi }, kimiMood, visuals): { reactions, effects }`.

- [x] `cooking lights the burner, shows the pan and steams`, and one case for each action that uses the room
- [x] `nothing shows until he has settled`
- [x] `the plates grow with the action`
- [x] `the ring light is soft when the camera is set up, full when filming, dark otherwise`
- [x] director: `the TV is dark until he sits down, and dark again when he stops`
- [x] director: `a new action at the same spot changes the picture at once`
- [x] director: `a page opened mid-dishes shows the plates so far`

### Task 5: The fridge

- `MandoLook.usesFridge?`, `MandoLook.via?`, `KimiLook.usesFridge?`; a new spot `fridge` for Mando.

- [x] `the fridge opens for Mando eating or cooking and for Kimi prepping, only when near`
- [x] `he stops by the fridge on his way to eat`
- [x] `no trip when the page opens mid-meal`
- [x] `a change of plan drops the trip`
- [x] `the open door and where they stand don't overlap`

### Task 6: The phone's glow and screen (only if it fits cleanly)

Left out. In the Blender model the phone's edge points at his face while he scrolls, so a screen needs the phone turned in his claws first, and its clips are about to be redone.

### Task 7: Look at it

- [x] Pictures of every effect from the default camera and closer. Final tuning for the default camera waits until the furniture and camera have moved (round 2).
- [x] Frame time before and after (the new lights cost something).
- [x] `docs/decisions.md`, `docs/progress.md`.
