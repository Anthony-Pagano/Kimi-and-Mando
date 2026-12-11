# Round 2: staging, and Mando's clips

Refines milestone 2 of `packages/viewer/plans/2026-12-12-viewer-actions-design.md`. Everything here was tried on the real studio page with the real models, at milestone 1a, by changing values in the browser only. Where milestone 1b or the review fixes since then need other values, `src/config/visuals.ts` has what was used.

The clips' keys, as tried, are at the end, in `build_mando.py`'s own `CLIPS` format: paste, then polish.

## What's wrong today

Measured from the default camera, in a 1920 × 1080 window:
- **He's tiny.** Standing, he is 100 px tall in the bedroom, 109 at the stove, 134 on the couch. The apartment fills only 63% of the width, and the top 23% of the window is empty.
- **We see his back.** The camera stands 40° round from the front (+z towards +x). The couch, stove and sink make him face 180°, so he is turned 140° away. The couch is also the living area's phone spot, so this hits gaming, TV, scrolling, posting, stats, takeout and couch naps, as well as cooking and dishes.
- **Things hide him.** The TV covers him from the hips down at the stove. The couch's back covers the couch nap. The open front door covers the moving-out box spot completely.
- **Hands miss.** In `sitGaming` his claws are 84 cm apart with the controller between them. In `eat` his claws stop beside his cheek (28 cm to the side), not at his mouth.

## Order of work, by how much it helps a viewer

1. A: staging (camera, furniture, spots). Helps every action. Do it first: every clip is made to be seen from its side.
2. B1: clips for stir, scrub, wash, mop, carry and walkCarry, and the eat and sitGaming repairs.
3. B2: sitTalk, vlog, type, search, and the phone poses.
4. C: asleep face, blanket, breathing.

---

## A. Staging

### A1. Furniture and spots

The main idea: he faces between 0° and about 100°, which is a front or three-quarter view from the camera at 36°.

| What | Now | Change to | Why |
| --- | --- | --- | --- |
| counter | against the back wall, 3.6 m | an island at [0.95, -1.95], 3.0 m wide, he stands behind it | he cooks and washes up facing us |
| counter height | top at 0.92 | top at **0.70** | at 0.92 it hides his hands and chest; his shoulder is at 0.92 |
| stove, sink | [1, -3.6], [2.8, -3.6] | [0.2, -1.95], [1.75, -1.95], both `turn: 180` | turned, the pan and foam stay in the same place relative to him |
| kitchenTable | [3.6, -2] | [3.5, -3.3] | clear of the island, seen over it |
| couch | [2.3, 2.9], facing the back | [-0.33, 1.75], `turn: -85`, against the low bedroom/bathroom wall | he faces 95°: face, hands and phone show |
| TV and stand | [2.3, -1.1] | [4.05, -1.1], `turn: -14`; stand 1.6 wide, 0.36 tall | picture still faces us; hides nobody's hands |
| coffeeTable, rug | [2.3, 1.4], [2.3, 1.2] | [1.22, 1.85] `turn: 95`, [1.5, 1.7] | in front of the couch |
| front door | hinge at the front edge | hinge at the back edge, [5.42, 2.1], opens the other way | open, it no longer stands between us and him |
| stool | [-2.25, -2.4] | [-2.07, -2.4] | his arms reach 0.5 m; from the old stool the keyboard is 0.62 m away |
| camera, ringLight | on the desk's middle | 0.15 m towards the wall, [-1.3, -2.4] | room for the laptop in front |
| back and left walls | 2.6 m | 2.1 m | nothing is taller, and it buys size on screen |

The pieces milestone 1b adds to the stove and sink (burner, pan, water, plates) must drop by the same 0.22 m as the counter.

Spots (`at`, facing; `from` where it has one):

| Spot | Value |
| --- | --- |
| stove | [0.2, -2.5], 0, from [0.2, -2.65] |
| sink | [1.75, -2.5], 0, from [1.75, -2.65] |
| kitchenStool | [2.75, -3.3], 70, from [2.1, -3.1] |
| kitchenIdle | [3.1, -2.2], 45 |
| couch | [-0.28, 1.7], 95, from [0.52, 1.7] |
| couchLie | [-0.2, 2.5], 5, from [0.52, 2.5] |
| deskStool | [-2.07, -2.4], 90 (`from` as now) |
| shower | as now, but facing 60 |
| livingIdle / livingFilm | [2.7, 1.1] / [2.4, 0.3], both 45 |
| cleanBedroom, cleanBathroom | [-2.9, -1.6] 90; [-3.1, 2.5] 50 |
| cleanKitchen, cleanLiving | [4.95, -2.2] 10; [2.8, 1.7] 20 |
| searchBedroom (desk) | [-2.15, -1.85], 95 |
| searchKitchen (fridge) | [4.2, -2.6], 120 |
| searchLiving (TV stand) | [2.85, -0.95], 95 |
| packBedroom, boxPile | as now but facing 60; [4.2, 3.1] 60 |

The rest of it, in the pieces' own measurements:
- Counter: body 3 × 0.64 × 0.62 m, top 3.1 × 0.06 × 0.68 m at 0.67, knobs at 0.5. Everything on the stove and sink drops 0.22 m.
- TV: 0.09 m lower, with its lower stand. It stands at [4.05, -1.13], a little behind the stand's middle.
- Front door: its leaf runs towards +z from the hinge (middle at +0.5, handle at +0.88), and it opens to -95°.

Also move: `propSpots.coffeeTable` to [1.15, 0.48, 1.7], `propSpots.couchArm` to [-0.12, 0.75, 0.62], and Kimi's `kitchenTable` and `couchCushions` spots (round 3 gives the values).

Checked: with these values `nav-grid` finds a way from the living area to every spot, and every standing point is free. Not checked: the seat and furniture tests, and the door's swing while he walks through.

### A2. Camera

| | Now | Change to |
| --- | --- | --- |
| `fov` | 40 | 28 |
| `position` | [10, 9, 12] | [9.45, 9.69, 13.11] |
| `target` | [0, 1, 0] | [0.2, -0.04, 0.31] |
| `fog` near, far | 18, 38 | 24, 46 (the camera stands further back) |

Result: he is 141 px tall in the bedroom (was 100), 153 at the island (was 109), about 168 on the couch (was 134). That is about 40% bigger at the back of the home, with the whole apartment in view. The camera also looks down a little more (31°, was 27°), to see over the island.

### A3. Bubbles must stay inside the window

The tighter framing puts the bedroom near the top of the window, where a thought over a speech bubble (about 170 px) would be cut off. Keep each stack inside the window: if its top would leave, slide it down, and sideways past the head if it would then cover it. Pure function (anchor point, stack size, window size → offset) with a test.

### A4. Bigger things in his hands

This is a toy style: oversized props are right. At the new framing 10 cm is about 10 px.
- Phone: **1.6 times** its size (0.21 × 0.11 m). Tried: it goes from invisible to readable.
- Spatula, sponge, chopsticks: about 1.5 times. Plate and food plate: radius 0.14. Noodle cup: 1.4 times.
- New props: `fork`, `mop` (below).

### What else was considered

| Option | Cost | Why not |
| --- | --- | --- |
| Turn only Mando, not the furniture | cheapest | he'd stir a pan beside him with his back to it |
| Move the camera to the other side | config only | the back and left walls are the full ones; everything would need turning |
| Camera only, no furniture | config only | bigger, but still the back of his head |
| A following camera | most work, and a non-goal | not needed: with A1 and A2 the poses read at the default view. The non-goal stands |

### How a reviewer checks A

- Default camera, 1920 × 1080: whole apartment in view, nothing cut off, no more than about 8% empty margin above and below.
- One still each of cookMeal, doDishes, gamingMarathon, watchTv, scrollPhone and a couch nap: **his face is visible in all six**.
- movingOut at 0.4: he and the box are fully visible with the door open.
- filmContent and a bedroom talk with long bubbles: no bubble cut off.

---

## B. The clips

### Rules for every clip

- **Units.** Positions are in his own frame: x to his left, y up, z forward, feet at 0, in metres. "Claws at" means the claw tips. Seated clips use the same frame, with the hips raised by `SIT_RAISE`.
- **Reach.** Shoulders at (±0.27, 0.92, 0); claw tips reach 0.54 m at most. Targets further than that make straight, stiff arms.
- **His head hides his hands.** It is half a metre wide and the camera looks down at 31°. Keep the whole forward bend (spine plus head) **under about 15°**, and turn or tilt the head towards the work instead. At 30° he became a brown ball with no face (tried). `search` is the only exception, so it's seen side-on.
- **Keep hands out from the chin**: either z ≥ 0.40, or below y 0.95, or beside the head.
- **Elbows out**, at least 0.05 m clear of his belly (radius 0.26 wide, 0.22 deep, middle at y 0.72).
- **Seams.** The last key equals the first (all the tables do).
- **Quaternion sign.** `build_clips` turns each key into a quaternion separately. If two neighbouring keys come out with opposite signs, the arm whips round the long way. Call `make_compatible` with the previous key's quaternion. The tables have no such flip now; edits could add one.
- **Seated clips** need an entry in `HIPS_MOVES`; every new clip needs its `poses`, `clipNames` and placeholder-mapping entries.
- **Props in hands.** "Sits" below says how the prop must end up relative to his body in that clip's main pose. The grip or the hold needs a turn for each clip to get there.

### B1. The big ones

**stir** (cookMeal): standing, 2.8 s, two circles
- Pose: right claws circle over the pan, middle (-0.22, 0.93, 0.43), radius 0.085, elbow out at (-0.36, 0.72, 0.12). Left claws rest on the counter edge at (0.30, 0.78, 0.30). Spine 4° + 4° forward, swaying 4°.
- Timing: one circle every 1.4 s. Head down and 14° right at the pan for 1.2 s, then up and level for 0.5 s, then back.
- Reads at a glance: a wide arm circle over a pan, with steam and a glowing burner.
- Prop: the spatula sits blade **down**, handle up through the claws, leaning 10–15° towards him. The blade's end is about 0.13 below the grip, touching the food (y about 0.82). Today's prop has its blade at the top, so it needs turning over.
- Likely mistake: small wrist circles. At this size, anything under 8 cm radius looks like standing still.

**scrub** (doDishes): standing, 1.6 s, two circles
- Pose: left claws hold the plate at (0.16, 0.88, 0.42), bobbing 3 cm. Right claws circle on it: middle (-0.02, 0.90, 0.46), 8 cm sideways, 5 cm up and down. Shoulders twist ±5° against the circle. Head 8° down, rocking ±4°.
- Reads: both hands together over the foam, quick and rubbing. Faster than stir and two-handed: that's the difference.
- Prop: the plate stands tilted, face towards him and up about 45°, its rim in the left claws, so we see a pale disc. The sponge lies flat against the plate, under the right claws.
- Likely mistake: the hands drift apart and it reads as clapping. Keep the sponge within 2 cm of the plate.

**wash** (shower): standing, 3.2 s
- Pose, 0–1.6 s: both claws on the sides of his head, going up and down in turn between (±0.25, 1.40, 0.06) and (±0.23, 1.30, 0.14), 0.4 s a stroke, elbows high and wide. The head rolls ±7° against them.
- Pose, 1.6–3.2 s: the left claws stay on his head. The right rub his belly: (-0.04, 0.86, 0.30) → (0.06, 0.76, 0.30) → (-0.06, 0.70, 0.30), then back up.
- Reads: elbows up either side of the head. Nothing else he does has that outline.
- Likely mistake: claws inside the skull. Keep them 0.27 m or more from the head's middle (0, 1.24, 0).

**mop** (deepClean; replaces the design's `wipe`): standing, 2.4 s
- Pose: hands still relative to the chest, right at (-0.06, 1.0, 0.29), left lower at (0, 0.76, 0.37). The **spine turns** ±22°, 6° forward, so the mop head sweeps an arc on the floor. Feet planted apart: left leg -8° forward and 6° out, right 10° back and 6° out. The head lags behind the sweep.
- Prop: a 1.1 m mop on `gripFront`, which follows the spine, so hands and handle stay together with no extra work. From (-0.08, 1.1, 0.26) down to the floor at (0.16, 0.04, 0.62), with a rounded sponge head 0.3 wide.
- Reads: a long pole and a sweep, from anywhere in the home.
- Why the change: the spray bottle and cloth are 7–10 cm, so about 10 px, and wiping needs a surface at the same height at every stop. A mop needs only floor.
- Likely mistake: rocking the spine forward and back; the mop head then lifts off the floor or sinks into it. Turn only.
- Sparkle puffs go at the mop head.

**carry** (movingOut, standing): 3 s. **walkCarry**: 1.4 s a stride
- Pose: claws under the box's front corners, (±0.20, 0.64, 0.40). Spine leans **back** 7° (8° walking). Head 6° forward to stay level.
- carry: at 1.5 s he hitches the box up (spine to -12° and back) with a small sway before and after.
- walkCarry: short steps (±20° at the hip, not 25°), knees up to 35°, and a 5° waddle towards the standing foot.
- Prop: the box upright on `gripFront`, resting on his forearms against his belly.
- Likely mistake: leaning forward, which makes the box look weightless. Turn only Hips and Spine, never Spine1 or Spine2: the box hangs from Spine, the arms from Spine2, and they would come apart.

**eat** (repair; fridge, noodles, takeout): seated, 2.4 s
- Pose: left claws hold the food in front of his chest, (0.12, 0.86, 0.33). Right claws dip to it at (0, 0.92, 0.36), rise to just beside his mouth at (-0.12, 1.12, 0.36) by 0.9 s, and hold there for 0.5 s while the head bobs twice (chewing).
- Props: food always in the **left**, level; fork or chopsticks in the **right**, pointing up and in towards his mouth, tips at about (0, 1.12, 0.30). So eatFromFridge and takeout become left food plus right fork; today the whole plate goes to his face.
- Likely mistake: the plate tipping as the arm lifts. It must stay level to within 10°.

**sitGaming** (repair): seated, 0.8 s
- Pose: claws at (±0.10, 0.86, 0.38), elbows out at (±0.42, 0.74, 0.08), spine 8° forward, shoulders rocking ±4° with the head against them, hands going up and down in turn by 3 cm.
- Prop: the controller on `gripFront` moved to between the claws, (0, 0.85, 0.38), face up and tilted 20° towards him.
- Likely mistake: hands level and still, which reads as holding a tray.

### B2. The rest

**sitTalk** (filming at the desk; talkToKimi when seated): seated, 3.6 s
- Poses: right hand sweeps out to (-0.46, 1.04, 0.28) at 0.5 s; both hands up and open at (±0.36, 1.08, 0.32) at 1.6 s; right hand points at the lens, (-0.12, 1.02, 0.46), from 2.1 to 2.7 s; rest low at (±0.30, 0.82, 0.32).
- Head: tilts ±5°, tips back 8° on the "big idea", nods on the point.
- Likely mistake: constant waving. Each pose needs a 0.3 s hold, or it's a blur from afar.

**vlog** (filming in the living area): standing, 3.2 s
- Pose: right claws hold the phone up and out at (-0.40, 1.24, 0.40), still apart from 3 cm of drift. Head and chest turned 12° + 8° towards it. Left hand waves, then talks: (0.46, 1.00, 0.28) → (0.38, 1.04, 0.32) → back, then (0.24, 0.98, 0.36).
- Prop: the phone upright, screen towards his face.
- Likely mistake: the phone in front of his face from our side. Keep it 0.35 m or more to his right. Keep the left hand below y 1.05, or it crosses Kimi.

**type** (lateNightGrind): seated, 1.2 s
- Pose: spine 7° + 5° forward. Claws at (±0.10, 0.69–0.76, 0.44), one up as the other is down, changing every 0.3 s. The head follows, ±5°.
- Contact: the keyboard is at y 0.66 in his frame (0.80 above the floor). The claws touch it on each down beat and never go through.
- Likely mistake: both hands moving together, which reads as drumming.

**search** (searchForItem): standing, 4.8 s
- Pose, 0–1.8 s: bent deep (hips 18°, spine 14° + 10°, knees 14°), head lifted 18° to keep the face visible and swinging ±14°. Arms down in front, rummaging in turn, 0.45 s a stroke.
- Pose, 2.3–4.3 s: upright, right claws shading his brow at (-0.15, 1.36, 0.30), left hand on his hip. He looks 35° right (towards us) for 0.8 s, then 35° left.
- Reads: bend, then a "where is it?" look-round.
- Likely mistake: seen from the front the bend vanishes. Keep the stops facing 90–120°.

**Phone poses**: seated, 2 s. Two new short clips; the design asks for "held up" and "held close" but names no clips for them.
- `sitPhone` (scrolling, ordering): phone low at (-0.14, 0.92, 0.36), slumped, left hand flopped on the seat. Add a thumb flick: RightHand z 0 → 12° → 0.
- `phoneUp` (postContent): phone out and up at (-0.24, 1.16, 0.46), head back. The left claws tap it at 0.6 s, then fly up at 0.9 s: "sent!"
- `phoneClose` (checkFollowerStats): both claws, phone at (0, 0.98, 0.38), spine 12° forward, head 14° down, peering.
- The phone stands upright in all three, screen towards his face, tilted back 20–30°.
- Likely mistake: the three looking alike. Compare their outlines side by side before calling it done.

### C. Sleep

- **Asleep face** (`faceAsleep`): each closed eye is a curve 0.052 wide sagging 0.012 in the middle, centred at (±0.075, 1.236). Paint it in the **cream face colour**, 0.005 thick: a dark line on the dark eye patches would be invisible. Mouth: a small open oval, 0.016 × 0.012, at (0.01, 1.115). Keep the blush.
- **Blanket** (sleep only): one soft blue mound over the legs and belly up to y 0.80 of his height, 1.55 wide, so no feet or shorts show. Shown only during `sleep`.
- **Breathing**: scale Spine1 1 → 1.07 → 1 over 5 s, with Spine2 scaled by the inverse, so the head and arms don't swell. Check that the viewer's loader keeps scale tracks. From the default camera breathing is under 3 px, so let the viewer also swell the blanket by 6% in step with it.
- **Nap**: same clip, no blanket, arms flopped.
- "Z"s: 0.14, 0.19 and 0.24 m, drifting up from his head. Use the teal of his slides (#3E8E9B): purple reads as Kimi's.
- Likely mistake: the face is seen at a low angle from the foot of the bed, so thin details vanish.

### How a reviewer checks B and C

Stills from the **default camera at 1920 × 1080, cut out 360 × 300 around him**, plus one 4-frame strip per clip.

| Clip | Pass if |
| --- | --- |
| stir | 4 frames 0.35 s apart: the hand is clearly in 4 places round the pan, the face is visible, the blade is down in the pan |
| scrub | both hands meet at the plate in every frame; the plate is a visible pale disc |
| wash | both elbows above his shoulders at 0–1.6 s; no claw inside the head |
| mop | the mop head touches the floor in every frame and moves more than 0.4 m |
| carry, walkCarry | hands touch the box in every frame; he leans back |
| eat | the utensil's tip is within 4 cm of his mouth at 1.1 s; the food stays level |
| sitGaming | both claws touch the controller |
| sitTalk, vlog | at least 3 clearly different hand positions in the strip |
| type | claws within 2 cm of the keys on the down beat, never through |
| search | one bent frame, one look-round frame, both named "searching" by someone who hasn't seen the spec |
| phones | scroll, post and stats side by side: three different outlines |
| asleep | in a still, a fresh person says "asleep", not "lying awake" |

Automatic: add the new clips to the existing clip tests (they loop, stay in place, right poses).

## Changes from the agreed design, and why

1. The kitchen counter becomes an island and the couch moves. The design says cooking and dishes are seen from behind; with this they aren't.
2. `deepClean` mops instead of wiping.
3. Two extra clips (`phoneUp`, `phoneClose`), and repairs to two existing ones (`eat`, `sitGaming`).
4. Food in the left hand, utensil in the right.
5. A new default camera. It doesn't follow anyone.

## Out of scope

Kimi (round 3), clutter and event pops (milestone 4), phone screen contents beyond a colour, new placeholder clips, sound, a following camera, a wet or shirtless Mando in the shower, finger movement.

## The clips' keys, as tried

Each bone's list is (seconds, x, y, z) in degrees. `hold` and `sitting` are `build_mando.py`'s own helpers.

```python
    "stir": (2.8, {
        "Spine": hold(2.8, 4, 0, 0),
        "Spine2": [(0, 4, -4, 0), (0.7, 4, 0, 0), (1.4, 4, -4, 0), (2.1, 4, 0, 0), (2.8, 4, -4, 0)],
        "RightArm": [(0, -70, 0, 90), (0.35, -55, 10, 90), (0.7, -35, 5, 70), (1.05, -45, 5, 70), (1.4, -70, 0, 90), (1.75, -55, 10, 90), (2.1, -35, 5, 70), (2.45, -45, 5, 70), (2.8, -70, 0, 90)],
        "RightForeArm": [(0, 0, 50, 0), (0.35, 0, 80, 10), (0.7, 0, 110, 5), (1.05, 0, 85, 0), (1.4, 0, 50, 0), (1.75, 0, 80, 10), (2.1, 0, 110, 5), (2.45, 0, 85, 0), (2.8, 0, 50, 0)],
        "LeftArm": hold(2.8, 0, 0, -55),
        "LeftForeArm": hold(2.8, 0, -115, 0),
        "Head": [(0, 8, -14, 0), (1.2, 10, -14, 4), (1.7, -4, 4, 0), (2.2, -4, 4, 0), (2.8, 8, -14, 0)],
    }),
    "scrub": (1.6, {
        "Spine": hold(1.6, 5, 0, 0),
        "Spine2": [(0, 5, 0, 0), (0.4, 5, 5, 0), (0.8, 5, 0, 0), (1.2, 5, -5, 0), (1.6, 5, 0, 0)],
        "RightArm": [(0, -80, 25, 105), (0.2, -85, 25, 115), (0.4, -80, 25, 110), (0.6, -60, 20, 100), (0.8, -80, 25, 105), (1, -85, 25, 115), (1.2, -80, 25, 110), (1.4, -60, 20, 100), (1.6, -80, 25, 105)],
        "RightForeArm": [(0, 0, 55, 5), (0.2, 0, 40, 5), (0.4, 0, 35, 0), (0.6, 0, 65, 0), (0.8, 0, 55, 5), (1, 0, 40, 5), (1.2, 0, 35, 0), (1.4, 0, 65, 0), (1.6, 0, 55, 5)],
        "LeftArm": [(0, -45, -15, -90), (0.8, -50, -10, -90), (1.6, -45, -15, -90)],
        "LeftForeArm": hold(1.6, 0, -85, -5),
        "Head": [(0, 8, 6, 4), (0.8, 8, 6, -4), (1.6, 8, 6, 4)],
    }),
    "wash": (3.2, {
        "LeftArm": [(0, -75, -60, 10), (0.4, -65, -45, 10), (0.8, -75, -60, 10), (1.2, -65, -45, 10), (1.6, -75, -60, 10), (2.4, -70, -50, 10), (3.2, -75, -60, 10)],
        "LeftForeArm": [(0, 0, -55, 5), (0.4, 0, -85, 5), (0.8, 0, -55, 5), (1.2, 0, -85, 5), (1.6, 0, -55, 5), (2.4, 0, -70, 5), (3.2, 0, -55, 5)],
        "RightArm": [(0, -85, 40, 25), (0.4, -105, 60, 20), (0.8, -85, 40, 25), (1.2, -105, 60, 20), (1.9, -15, 70, 20), (2.2, -15, 105, 25), (2.5, 5, 70, 30), (2.8, -5, 45, 20), (3.2, -85, 40, 25)],
        "RightForeArm": [(0, 0, 85, 0), (0.4, 0, 55, 0), (0.8, 0, 85, 0), (1.2, 0, 55, 0), (1.9, 0, 90, 10), (2.2, 0, 60, 10), (2.5, 0, 75, 10), (2.8, 0, 105, 10), (3.2, 0, 85, 0)],
        "Head": [(0, -4, 0, 7), (0.4, -4, 0, -7), (0.8, -4, 0, 7), (1.2, -4, 0, -7), (2.2, 6, 0, 4), (3.2, -4, 0, 7)],
        "Spine2": [(0, 0, 0, 3), (0.4, 0, 0, -3), (0.8, 0, 0, 3), (1.2, 0, 0, -3), (2.2, 3, 0, 0), (3.2, 0, 0, 3)],
    }),
    "mop": (2.4, {
        "Spine": [(0, 6, -22, 0), (1.2, 6, 22, 0), (2.4, 6, -22, 0)],
        "Head": [(0, 2, 14, 0), (1.2, 2, -8, 0), (2.4, 2, 14, 0)],
        "RightArm": hold(2.4, -50, 30, 95),
        "RightForeArm": hold(2.4, 0, 95, 0),
        "LeftArm": hold(2.4, -55, -50, -100),
        "LeftForeArm": hold(2.4, 0, -55, -10),
        "LeftUpLeg": hold(2.4, -8, 0, 6),
        "RightUpLeg": hold(2.4, 10, 0, -6),
    }),
    "search": (4.8, {
        "Hips": [(0, 18, 0, 0), (1.8, 18, 0, 0), (2.3, 0, 0, 0), (4.3, 0, 0, 0), (4.8, 18, 0, 0)],
        "Spine": [(0, 14, 0, 0), (1.8, 14, 0, 0), (2.3, -3, 0, 0), (4.3, -3, 0, 0), (4.8, 14, 0, 0)],
        "Spine2": [(0, 10, 0, 0), (1.8, 10, 0, 0), (2.3, 0, 0, 0), (4.3, 0, 0, 0), (4.8, 10, 0, 0)],
        "LeftUpLeg": [(0, -30, 0, 0), (1.8, -30, 0, 0), (2.3, 0, 0, 0), (4.3, 0, 0, 0), (4.8, -30, 0, 0)],
        "RightUpLeg": [(0, -30, 0, 0), (1.8, -30, 0, 0), (2.3, 0, 0, 0), (4.3, 0, 0, 0), (4.8, -30, 0, 0)],
        "LeftLeg": [(0, 14, 0, 0), (1.8, 14, 0, 0), (2.3, 0, 0, 0), (4.3, 0, 0, 0), (4.8, 14, 0, 0)],
        "RightLeg": [(0, 14, 0, 0), (1.8, 14, 0, 0), (2.3, 0, 0, 0), (4.3, 0, 0, 0), (4.8, 14, 0, 0)],
        "LeftArm": [(0, -85, 0, -85), (0.45, -60, 0, -85), (0.9, -85, 0, -85), (1.35, -60, 0, -85), (1.8, -85, 0, -85), (2.4, 5, 0, -55), (4.2, 5, 0, -55), (4.8, -85, 0, -85)],
        "LeftForeArm": [(0, 0, -30, 0), (0.45, 0, -55, 0), (0.9, 0, -30, 0), (1.35, 0, -55, 0), (1.8, 0, -30, 0), (2.4, 0, -95, 0), (4.2, 0, -95, 0), (4.8, 0, -30, 0)],
        "RightArm": [(0, -60, 0, 85), (0.45, -85, 0, 85), (0.9, -60, 0, 85), (1.35, -85, 0, 85), (1.8, -60, 0, 85), (2.4, -140, 0, 95), (4.2, -140, 0, 95), (4.8, -60, 0, 85)],
        "RightForeArm": [(0, 0, 55, 0), (0.45, 0, 30, 0), (0.9, 0, 55, 0), (1.35, 0, 30, 0), (1.8, 0, 55, 0), (2.4, 0, 15, 10), (4.2, 0, 15, 10), (4.8, 0, 55, 0)],
        "Head": [(0, -18, 14, 0), (0.9, -18, -14, 0), (1.8, -18, 14, 0), (2.4, 0, -35, 0), (3.2, 0, -35, 0), (3.6, 0, 35, 0), (4.2, 0, 35, 0), (4.8, -18, 14, 0)],
    }),
    "carry": (3, {
        "RightArm": hold(3, -30, 15, 85),
        "RightForeArm": hold(3, 0, 50, 10),
        "LeftArm": hold(3, -25, -25, -80),
        "LeftForeArm": hold(3, 0, -50, 0),
        "Spine": [(0, -7, 0, 0), (1.2, -7, 0, 3), (1.5, -12, 0, 0), (1.8, -7, 0, -3), (3, -7, 0, 0)],
        "Head": [(0, 6, 0, 4), (1.5, 2, 0, 0), (3, 6, 0, 4)],
    }),
    "walkCarry": (1.4, {
        "RightArm": hold(1.4, -30, 15, 85),
        "RightForeArm": hold(1.4, 0, 50, 10),
        "LeftArm": hold(1.4, -25, -25, -80),
        "LeftForeArm": hold(1.4, 0, -50, 0),
        "LeftUpLeg": [(0, 20, 0, 0), (0.7, -22, 0, 0), (1.4, 20, 0, 0)],
        "RightUpLeg": [(0, -22, 0, 0), (0.7, 20, 0, 0), (1.4, -22, 0, 0)],
        "LeftLeg": [(0, 5, 0, 0), (0.35, 35, 0, 0), (0.7, 5, 0, 0), (1.05, 8, 0, 0), (1.4, 5, 0, 0)],
        "RightLeg": [(0, 5, 0, 0), (0.35, 8, 0, 0), (0.7, 5, 0, 0), (1.05, 35, 0, 0), (1.4, 5, 0, 0)],
        "Spine": [(0, -8, 0, 0), (0.35, -8, 0, 5), (0.7, -8, 0, 0), (1.05, -8, 0, -5), (1.4, -8, 0, 0)],
        "Head": hold(1.4, 6, 10, 0),
    }),
    "sitTalk": (3.6, {
        **sitting(3.6),
        "RightArm": [(0, -5, 0, 70), (0.5, -40, -15, 60), (1, -15, -5, 60), (1.6, -45, -5, 60), (2.1, -65, 0, 110), (2.7, -60, 0, 105), (3.6, -5, 0, 70)],
        "RightForeArm": [(0, 0, 105, 0), (0.5, 0, 105, -10), (1, 0, 100, 0), (1.6, 0, 100, 0), (2.1, 0, 50, 0), (2.7, 0, 55, 0), (3.6, 0, 105, 0)],
        "LeftArm": [(0, 5, 0, -75), (1, -5, 0, -75), (1.6, -45, 0, -70), (2.1, 0, 0, -70), (3.6, 5, 0, -75)],
        "LeftForeArm": [(0, 0, -105, 0), (1, 0, -105, 0), (1.6, 0, -100, 10), (2.1, 0, -110, 0), (3.6, 0, -105, 0)],
        "Head": [(0, 0, 0, 0), (0.5, -4, -8, 5), (1, 4, 0, 0), (1.6, -8, 4, -5), (2.1, 4, 0, 0), (2.7, -2, 0, 4), (3.6, 0, 0, 0)],
        "Spine2": [(0, 0, 0, 0), (0.5, 0, -6, 0), (1.6, -4, 0, 0), (2.1, 6, 4, 0), (2.7, 6, 4, 0), (3.6, 0, 0, 0)],
    }),
    "vlog": (3.2, {
        "RightArm": [(0, -115, -5, 75), (1.6, -120, -5, 75), (3.2, -115, -5, 75)],
        "RightForeArm": hold(3.2, 0, 25, 0),
        "LeftArm": [(0, 5, 0, -35), (0.5, -30, 10, -35), (0.8, -35, -5, -35), (1.1, -30, 10, -35), (1.6, -5, 0, -35), (2.4, -30, -30, -35), (3.2, 5, 0, -35)],
        "LeftForeArm": [(0, 0, -115, 0), (0.5, 0, -100, 5), (0.8, 0, -100, 5), (1.1, 0, -100, 5), (1.6, 0, -110, 0), (2.4, 0, -95, 0), (3.2, 0, -115, 0)],
        "Spine2": hold(3.2, -4, -8, 0),
        "Head": [(0, -4, -12, 4), (0.8, -6, -12, 8), (1.6, -2, -12, -4), (2.4, -6, -12, 0), (3.2, -4, -12, 4)],
    }),
    "type": (1.2, {
        **sitting(1.2),
        "Spine": hold(1.2, 7, 0, 0),
        "Spine2": hold(1.2, 5, 0, 0),
        "RightArm": hold(1.2, -50, 20, 95),
        "RightForeArm": [(0, 0, 40, 10), (0.3, 0, 55, 10), (0.6, 0, 40, 10), (0.9, 0, 55, 10), (1.2, 0, 40, 10)],
        "LeftArm": [(0, -45, -20, -95), (0.3, -55, -20, -100), (0.6, -45, -20, -95), (0.9, -55, -20, -100), (1.2, -45, -20, -95)],
        "LeftForeArm": [(0, 0, -60, -10), (0.3, 0, -35, -10), (0.6, 0, -60, -10), (0.9, 0, -35, -10), (1.2, 0, -60, -10)],
        "Head": [(0, 4, 5, 0), (0.6, 4, -5, 0), (1.2, 4, 5, 0)],
    }),
    "sitGaming": (0.8, {
        **sitting(0.8),
        "Spine": hold(0.8, 8, 0, 0),
        "Spine2": [(0, 0, 0, 0), (0.2, 0, 0, 4), (0.6, 0, 0, -4), (0.8, 0, 0, 0)],
        "RightArm": [(0, -30, 30, 80), (0.4, -35, 30, 80), (0.8, -30, 30, 80)],
        "RightForeArm": hold(0.8, 0, 90, 5),
        "LeftArm": [(0, -35, -30, -80), (0.4, -30, -30, -80), (0.8, -35, -30, -80)],
        "LeftForeArm": hold(0.8, 0, -90, -10),
        "Head": [(0, -2, 0, 4), (0.4, -2, 0, -4), (0.8, -2, 0, 4)],
    }),
    "eat": (2.4, {
        **sitting(2.4),
        "LeftArm": [(0, -20, -35, -70), (0.8, -25, -40, -70), (1.4, -25, -40, -70), (2.4, -20, -35, -70)],
        "LeftForeArm": hold(2.4, 0, -95, 0),
        "RightArm": [(0, -60, 55, 80), (0.3, -60, 55, 90), (0.9, -65, 45, 70), (1.4, -65, 45, 70), (2.4, -60, 55, 80)],
        "RightForeArm": [(0, 0, 75, 5), (0.3, 0, 70, 5), (0.9, 0, 80, 0), (1.4, 0, 80, 0), (2.4, 0, 75, 5)],
        "Head": [(0, 8, 0, 0), (0.9, 0, -4, 0), (1.1, 5, -4, 0), (1.3, 0, -4, 0), (1.5, 5, 0, 0), (2.4, 8, 0, 0)],
    }),
    "sitPhone": (2, {
        **sitting(2),
        "Spine": hold(2, 6, 0, 0),
        "RightArm": hold(2, -30, 20, 85),
        "RightForeArm": hold(2, 0, 100, 0),
        "LeftArm": hold(2, 15, 0, -75),
        "LeftForeArm": hold(2, 0, -95, -10),
        "Head": [(0, 12, -8, 0), (1, 14, -8, 3), (2, 12, -8, 0)],
    }),
    "phoneUp": (2, {
        **sitting(2),
        "Spine": hold(2, 0, 0, 0),
        "RightArm": hold(2, -85, 0, 90),
        "RightForeArm": hold(2, 0, 45, 0),
        "LeftArm": [(0, -55, -10, -100), (0.6, -85, -10, -115), (0.9, -110, -10, -110), (2, -55, -10, -100)],
        "LeftForeArm": [(0, 0, -65, -5), (0.6, 0, -30, -5), (0.9, 0, -30, -5), (2, 0, -65, -5)],
        "Head": [(0, -4, -8, 0), (0.9, -10, -8, 0), (2, -4, -8, 0)],
    }),
    "phoneClose": (2, {
        **sitting(2),
        "Spine": hold(2, 12, 0, 0),
        "RightArm": hold(2, -50, 25, 100),
        "RightForeArm": hold(2, 0, 95, 5),
        "LeftArm": hold(2, -45, -25, -100),
        "LeftForeArm": hold(2, 0, -95, -5),
        "Head": [(0, 14, -3, 0), (1, 16, 3, 0), (2, 14, -3, 0)],
    }),
```
